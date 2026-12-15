# Sumar E022 (posible FEVI ≤ 45 %) a la demo

Se hace sobre la demo con PDF (`DEPLOY-PDF-SHD.md`), o junto con ella: E022 usa el mismo extractor. Los comandos de Terraform y de AWS los ejecuta solo el responsable. Son de **PowerShell**, desde la raíz del repositorio.

**Antes de empezar**

- El `README.md` del paquete E022 dice que no autoriza por sí mismo el despliegue ni la transferencia de estudios. Confirmalo con su autor antes de subirlo.
- E022 es un modelo de investigación, sin validación clínica. Su puntaje no es una probabilidad calibrada.
- El código de la app tiene que incluir el adaptador de E022 (`E022_SAGEMAKER_ENDPOINT_NAME`).
- **Se reemplaza la EC2**: unos minutos sin servicio y certificado nuevo. RDS, S3, secretos e IP elástica se conservan.
- No cargues PDF de pacientes reales sin el plazo de conservación definido (constitución, principio VI).

```powershell
$cuenta = "<ID_DE_CUENTA>"
$registro = "$cuenta.dkr.ecr.sa-east-1.amazonaws.com"
$e022 = "$env:USERPROFILE\Downloads\ModeloE022"
```

## 1. Repositorio de la imagen y rol (operador)

Hasta terminar los pasos 2 y 3 no apliques ningún otro plan de `infra/environments/dev`, tampoco para encender o apagar SHD. El catálogo crea el modelo de `e022` aunque esté apagado, y falla si todavía no están la imagen y el artefacto. Por eso este primer apply es parcial. Con el tfvars de la demo, además, el plan completo reemplaza la EC2.

```powershell
terraform -chdir=infra/environments/dev init
terraform -chdir=infra/environments/dev plan -var-file='<demo.tfvars>' '-target=module.e022_registry' '-target=module.sagemaker_execution_role' -out='<repos.tfplan>'
terraform -chdir=infra/environments/dev apply '<repos.tfplan>'
```

## 2. Imagen (operador)

Se sube la imagen congelada, la misma que se verificó, sin reconstruirla. Si todavía no está cargada en Docker:

```powershell
tar -cf "$env:TEMP\e022-oci.tar" -C "$e022\image-linux-amd64" .
docker load -i "$env:TEMP\e022-oci.tar"
Remove-Item "$env:TEMP\e022-oci.tar"
```

El identificador tiene que ser `sha256:a75ab8b1c355f5f555d0f6f681484270f56ebf95e2df280e722733d1dcaf4cb1`:

```powershell
docker image inspect --format '{{.Id}}' pfg-e022-sagemaker:pilot-1
cmd /c "aws ecr get-login-password --region sa-east-1 | docker login --username AWS --password-stdin $registro"
docker tag pfg-e022-sagemaker:pilot-1 "$registro/medicia-dev-e022:0.1.0"
docker push "$registro/medicia-dev-e022:0.1.0"
```

## 3. Artefacto del modelo (operador)

Se sube el `model.tar.gz` original, sin descomprimir ni volver a empaquetar: la app registra su huella como versión del modelo.

```powershell
(Get-FileHash "$e022\model.tar.gz" -Algorithm SHA256).Hash.ToLower()
# a453f8cbcb580f8ff0e591ba90e872931a658d60e0fedb6184d4a619e9583f96
aws s3 cp "$e022\model.tar.gz" "s3://medicia-models-dev-$cuenta/e022/0.1.0/model.tar.gz" --region sa-east-1
```

## 4. Paquete de la app (operador)

Igual que en `DEPLOY-DEMO.md`, pasos 1 y 2, con un nombre nuevo (acá `demo-v5`; anotá el SHA-256 que imprime):

```powershell
New-Item -ItemType Directory -Force release-out | Out-Null
docker run --rm --platform linux/amd64 -v "${PWD}:/src:ro" -v "${PWD}/release-out:/out" node:24-bookworm bash /src/infra/scripts/build-demo-release.sh demo-v5
aws s3 cp release-out/demo-v5.tar.gz "s3://medicia-releases-dev-$cuenta/releases/demo-v5.tar.gz" --region sa-east-1
```

## 5. Límites de permisos (administrador)

Va recién acá, y **seguido del paso 6**: desde que se aplica, la EC2 actual ya no puede volver a bajar el paquete anterior, así que un reinicio en el medio dejaría la demo caída.

En el tfvars privado de `bootstrap`, actualizá `demo_runtime`:

```hcl
demo_runtime = {
  # user_pool_arn y secret_arns: sin cambios
  release_key = "releases/demo-v5.tar.gz"
  model_endpoint_arns = [
    "arn:aws:sagemaker:sa-east-1:<ID_DE_CUENTA>:endpoint/medicia-dev-echonext-mini",
    "arn:aws:sagemaker:sa-east-1:<ID_DE_CUENTA>:endpoint/medicia-dev-shd",
    "arn:aws:sagemaker:sa-east-1:<ID_DE_CUENTA>:endpoint/medicia-dev-e022",
  ]
  pdf_extractor = true
}
```

```powershell
terraform -chdir=infra/bootstrap init
terraform -chdir=infra/bootstrap plan -var-file='<bootstrap.tfvars>' -out='<bootstrap.tfplan>'
terraform -chdir=infra/bootstrap apply '<bootstrap.tfplan>'
```

Esperado: cambian `medicia-dev-sagemaker-boundary` y `medicia-dev-demo-boundary`. Nada más.

## 6. Aplicar (operador)

En el tfvars privado de la demo, dentro de `demo`, cambiá `release_key` y `release_sha256`. `extractor_image` queda como en `DEPLOY-PDF-SHD.md`.

```powershell
terraform -chdir=infra/environments/dev plan -var-file='<demo.tfvars>' -out='<demo.tfplan>'
```

**Revisá el plan.** Esperado: reemplazo de la EC2 y de la asociación de la IP; cambios en la política del rol web; un modelo y una configuración de punto de inferencia nuevos para `e022`; **ningún punto de inferencia**. Rechazalo si borra o reemplaza RDS, Cognito o buckets.

```powershell
terraform -chdir=infra/environments/dev apply '<demo.tfplan>'
```

## 7. Encender, comprobar y apagar

En `infra/environments/dev/variables.tf`, entrada `e022`, poné `enabled = true` y aplicá **siempre con el tfvars de la demo** (sin él, el plan propone destruirla):

```powershell
terraform -chdir=infra/environments/dev plan -var-file='<demo.tfvars>' -out='<e022.tfplan>'
terraform -chdir=infra/environments/dev apply '<e022.tfplan>'
```

El plan tiene que agregar **un `aws_sagemaker_endpoint` y nada más**. Desde ahí cobra 0,089 USD por hora. Con E022 apagado, esa parte del análisis termina como fallida.

Comprobá subiendo un PDF anonimizado y ejecutando el análisis integrado. Si el punto no arranca, mirá `/aws/sagemaker/Endpoints/medicia-dev-e022` en CloudWatch. E022 se probó en la demo con los cuatro puntos de inferencia encendidos: el PDF devolvió SHD, E022 y HVI.

Para apagar: `enabled = false` y los mismos dos comandos; el plan solo destruye el punto. Comprobá que no quede nada cobrando:

```powershell
aws sagemaker list-endpoints --region sa-east-1
```

No commitees `enabled = true`.

## Volver atrás

1. Apagá E022.
2. **Administrador:** en `demo_runtime`, volvé al `release_key` anterior y quitá el punto de E022; plan y apply de `bootstrap`.
3. **Operador, enseguida:** en el tfvars de la demo, poné los `release_key` y `release_sha256` anteriores; plan y apply. Vuelve a reemplazar la EC2.

La app anterior ignora `E022_SAGEMAKER_ENDPOINT_NAME`. El repositorio, el artefacto y el modelo pueden quedar: apagados no cobran por hora.
