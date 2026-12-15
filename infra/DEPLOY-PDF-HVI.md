# Sumar HVI (posible pared del ventrículo izquierdo ≥ 13 mm) a la demo

Se hace sobre la demo con PDF (`DEPLOY-PDF-SHD.md`) y E022 (`DEPLOY-PDF-E022.md`), o junto con ellas: HVI usa el mismo extractor. Los comandos de Terraform y de AWS los ejecuta solo el responsable. Son de **PowerShell**, desde la raíz del repositorio.

**Antes de empezar**

- HVI es un modelo de investigación (E-018 combinado, repositorio `medicia-ml`, carpeta `hvi-local`), sin validación clínica. Su puntaje no es una probabilidad calibrada y no es un diagnóstico de hipertrofia ventricular ni una medida de masa indexada.
- Confirmá con su autor que el modelo se puede desplegar y que se pueden transferir estudios antes de subirlo.
- El código de la app tiene que incluir el adaptador de HVI (`HVI_SAGEMAKER_ENDPOINT_NAME`).
- **Se reemplaza la EC2**: unos minutos sin servicio y certificado nuevo. RDS, S3, secretos e IP elástica se conservan.
- No cargues PDF de pacientes reales sin el plazo de conservación definido (constitución, principio VI).

```powershell
$cuenta = "<ID_DE_CUENTA>"
$registro = "$cuenta.dkr.ecr.sa-east-1.amazonaws.com"
$hvi = "<carpeta con el model.tar.gz de HVI>"
```

## 1. Repositorio de la imagen y rol (operador)

Hasta terminar los pasos 2 y 3 no apliques ningún otro plan de `infra/environments/dev`, tampoco para encender o apagar SHD o E022. El catálogo crea el modelo de `hvi` aunque esté apagado, y falla si todavía no están la imagen y el artefacto. Por eso este primer apply es parcial. Con el tfvars de la demo, además, el plan completo reemplaza la EC2.

```powershell
terraform -chdir=infra/environments/dev init
terraform -chdir=infra/environments/dev plan -var-file='<demo.tfvars>' '-target=module.hvi_registry' '-target=module.sagemaker_execution_role' -out='<repos.tfplan>'
terraform -chdir=infra/environments/dev apply '<repos.tfplan>'
```

## 2. Imagen (operador)

Se sube la imagen congelada, la misma que se verificó, sin reconstruirla. Si todavía no está cargada en Docker:

```powershell
tar -cf "$env:TEMP\hvi-oci.tar" -C "$hvi\image-linux-amd64" .
docker load -i "$env:TEMP\hvi-oci.tar"
Remove-Item "$env:TEMP\hvi-oci.tar"
```

El identificador tiene que ser `sha256:770f23e3c9a2247af699fe5ee72b4316c331e729e7a65e5cd785b7980c30db4b`:

```powershell
docker image inspect --format '{{.Id}}' pfg-hvi-sagemaker:pilot-1
cmd /c "aws ecr get-login-password --region sa-east-1 | docker login --username AWS --password-stdin $registro"
docker tag pfg-hvi-sagemaker:pilot-1 "$registro/medicia-dev-hvi:0.1.0"
docker push "$registro/medicia-dev-hvi:0.1.0"
```

## 3. Artefacto del modelo (operador)

Se sube el `model.tar.gz` original, sin descomprimir ni volver a empaquetar: la app registra su huella como versión del modelo.

```powershell
(Get-FileHash "$hvi\model.tar.gz" -Algorithm SHA256).Hash.ToLower()
# 20b0b768522670d2cc41ded2e392189d28ea6234d022346e4ae862b627e8e53a
aws s3 cp "$hvi\model.tar.gz" "s3://medicia-models-dev-$cuenta/hvi/0.1.0/model.tar.gz" --region sa-east-1
```

## 4. Paquete de la app (operador)

Igual que en `DEPLOY-DEMO.md`, pasos 1 y 2, con un nombre nuevo (acá `demo-v6`; anotá el SHA-256 que imprime):

```powershell
New-Item -ItemType Directory -Force release-out | Out-Null
docker run --rm --platform linux/amd64 -v "${PWD}:/src:ro" -v "${PWD}/release-out:/out" node:24-bookworm bash /src/infra/scripts/build-demo-release.sh demo-v6
aws s3 cp release-out/demo-v6.tar.gz "s3://medicia-releases-dev-$cuenta/releases/demo-v6.tar.gz" --region sa-east-1
```

## 5. Límites de permisos (administrador)

Va recién acá, y **seguido del paso 6**: desde que se aplica, la EC2 actual ya no puede volver a bajar el paquete anterior, así que un reinicio en el medio dejaría la demo caída.

En el tfvars privado de `bootstrap`, actualizá `demo_runtime`:

```hcl
demo_runtime = {
  # user_pool_arn y secret_arns: sin cambios
  release_key = "releases/demo-v6.tar.gz"
  model_endpoint_arns = [
    "arn:aws:sagemaker:sa-east-1:<ID_DE_CUENTA>:endpoint/medicia-dev-echonext-mini",
    "arn:aws:sagemaker:sa-east-1:<ID_DE_CUENTA>:endpoint/medicia-dev-shd",
    "arn:aws:sagemaker:sa-east-1:<ID_DE_CUENTA>:endpoint/medicia-dev-e022",
    "arn:aws:sagemaker:sa-east-1:<ID_DE_CUENTA>:endpoint/medicia-dev-hvi",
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

**Revisá el plan.** Esperado: reemplazo de la EC2 y de la asociación de la IP; cambios en la política del rol web; un modelo y una configuración de punto de inferencia nuevos para `hvi`; **ningún punto de inferencia**. Rechazalo si borra o reemplaza RDS, Cognito o buckets.

```powershell
terraform -chdir=infra/environments/dev apply '<demo.tfplan>'
```

## 7. Encender, comprobar y apagar

En `infra/environments/dev/variables.tf`, entrada `hvi`, poné `enabled = true` y aplicá **siempre con el tfvars de la demo** (sin él, el plan propone destruirla):

```powershell
terraform -chdir=infra/environments/dev plan -var-file='<demo.tfvars>' -out='<hvi.tfplan>'
terraform -chdir=infra/environments/dev apply '<hvi.tfplan>'
```

El plan tiene que agregar **un `aws_sagemaker_endpoint` y nada más**. Desde ahí cobra 0,089 USD por hora. Con HVI apagado, esa parte del análisis termina como fallida.

Comprobá subiendo un PDF anonimizado y ejecutando el análisis integrado. Si el punto no arranca, mirá `/aws/sagemaker/Endpoints/medicia-dev-hvi` en CloudWatch. HVI se probó en la demo con los cuatro puntos de inferencia encendidos: el PDF devolvió SHD, E022 y HVI.

Para apagar: `enabled = false` y los mismos dos comandos; el plan solo destruye el punto. Comprobá que no quede nada cobrando:

```powershell
aws sagemaker list-endpoints --region sa-east-1
```

No commitees `enabled = true`.

## Volver atrás

1. Apagá HVI.
2. **Administrador:** en `demo_runtime`, volvé al `release_key` anterior y quitá el punto de HVI; plan y apply de `bootstrap`.
3. **Operador, enseguida:** en el tfvars de la demo, poné los `release_key` y `release_sha256` anteriores; plan y apply. Vuelve a reemplazar la EC2.

La app anterior ignora `HVI_SAGEMAKER_ENDPOINT_NAME`. El repositorio, el artefacto y el modelo pueden quedar: apagados no cobran por hora.
