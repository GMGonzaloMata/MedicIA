# Sumar PDF y SHD a la demo (spec 015)

Se hace sobre la demo ya desplegada (`DEPLOY-DEMO.md`). Los comandos de Terraform y de AWS los ejecuta solo el responsable. Son de **PowerShell**, desde la raíz del repositorio (salvo el paso 7.2 y 7.3, que se ejecutan en la EC2).

**Antes de empezar**

- **Se reemplaza la EC2**: unos minutos sin servicio y certificado nuevo. RDS, S3, secretos e IP elástica se conservan.
- No hay migraciones nuevas de las especificaciones 013, 014 y 015. Si la base de la demo no tiene aplicadas las anteriores, aplicalas como siempre antes.
- Elegí el nombre del paquete nuevo (por ejemplo `demo-v2`): se usa en los pasos 4, 5 y 6.
- Las etiquetas de ECR son inmutables: si tenés que volver a subir una imagen, usá `0.1.1` y actualizá el catálogo.
- No cargues PDF de pacientes reales sin el plazo de conservación definido (constitución, principio VI).

```powershell
$cuenta = "896618135592"
$registro = "$cuenta.dkr.ecr.sa-east-1.amazonaws.com"
$ml = "C:\Facultad\MedicIA\medicia-ml\shd-local"
```

## 1. Repositorios de imágenes y rol (operador)

SageMaker exige que la imagen y el artefacto existan antes de crear el modelo, por eso este primer `apply` es parcial.

```powershell
terraform -chdir=infra/environments/dev init
terraform -chdir=infra/environments/dev plan -var-file='<base-dev.tfvars>' -var-file='<demo.tfvars>' -target=module.shd_registry -target=module.extractor_registry -target=module.sagemaker_execution_role -out='<repos.tfplan>'
terraform -chdir=infra/environments/dev apply '<repos.tfplan>'
```

Acá `<demo.tfvars>` todavía es el actual, sin `extractor_image`.

## 2. Imágenes (operador)

```powershell
cmd /c "aws ecr get-login-password --region sa-east-1 | docker login --username AWS --password-stdin $registro"

# SHD
docker build --platform linux/amd64 --provenance=false --sbom=false -t "$registro/medicia-dev-shd:0.1.0" $ml
docker push "$registro/medicia-dev-shd:0.1.0"

# Extractor. El contexto tiene las fuentes del lector y no se versiona (specs/013-modelo-shd-local/research.md, R7).
Copy-Item runtime\pdf-e022\extractor.py "$ml\extractor-context\"
docker build --platform linux/amd64 --provenance=false --sbom=false --build-context e022base=docker-image://python:3.11-slim@sha256:7032841967d07aa3353905945dc186901c89b6b319c61425f4439f677a4a8a34 -t "$registro/medicia-dev-pdf-extractor:0.1.0" "$ml\extractor-context"
docker push "$registro/medicia-dev-pdf-extractor:0.1.0"
aws ecr describe-images --repository-name medicia-dev-pdf-extractor --image-ids imageTag=0.1.0 --region sa-east-1 --query "imageDetails[0].imageDigest" --output text
```

Anotá el último resultado (`sha256:…`): es el digest del extractor.

## 3. Artefacto del modelo (operador)

```powershell
python -I "$ml\empaquetar.py" --paquete '<carpeta del paquete SHD>' --salida "$env:TEMP\shd-artefacto"
aws s3 cp "$env:TEMP\shd-artefacto\model.tar.gz" "s3://medicia-models-dev-$cuenta/shd/0.1.0/model.tar.gz" --region sa-east-1
Remove-Item -Recurse "$env:TEMP\shd-artefacto"
```

## 4. Paquete de la app (operador)

Igual que en `DEPLOY-DEMO.md`, pasos 1 y 2, con el nombre nuevo (anotá el SHA-256 que imprime):

```powershell
New-Item -ItemType Directory -Force release-out | Out-Null
docker run --rm --platform linux/amd64 -v "${PWD}:/src:ro" -v "${PWD}/release-out:/out" node:24-bookworm bash /src/infra/scripts/build-demo-release.sh demo-v2
aws s3 cp release-out/demo-v2.tar.gz "s3://medicia-releases-dev-$cuenta/releases/demo-v2.tar.gz" --region sa-east-1
```

## 5. Límites de permisos (administrador)

Va recién acá, y **seguido del paso 6**: desde que se aplica, la EC2 actual ya no puede volver a bajar el paquete anterior, así que un reinicio en el medio dejaría la demo caída.

En el tfvars privado de `bootstrap`, actualizá `demo_runtime`: sumá el punto de SHD, activá el extractor y poné el paquete nuevo. Dejá el resto igual.

```hcl
demo_runtime = {
  # user_pool_arn y secret_arns: sin cambios
  release_key = "releases/demo-v2.tar.gz"
  model_endpoint_arns = [
    "arn:aws:sagemaker:sa-east-1:896618135592:endpoint/medicia-dev-echonext-mini",
    "arn:aws:sagemaker:sa-east-1:896618135592:endpoint/medicia-dev-shd",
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

En el tfvars privado de la demo, dentro de `demo`, cambiá `release_key` y `release_sha256` y agregá:

```hcl
  extractor_image = "896618135592.dkr.ecr.sa-east-1.amazonaws.com/medicia-dev-pdf-extractor@sha256:<digest del paso 2>"
```

```powershell
terraform -chdir=infra/environments/dev plan -var-file='<base-dev.tfvars>' -var-file='<demo.tfvars>' -out='<demo.tfplan>'
```

**Revisá el plan.** Esperado: reemplazo de la EC2 y de la asociación de la IP; cambios en la política del rol web; un modelo y una configuración de punto de inferencia nuevos para `shd`; **ningún punto de inferencia**. Rechazalo si borra o reemplaza RDS, Cognito o buckets.

```powershell
terraform -chdir=infra/environments/dev apply '<demo.tfplan>'
```

## 7. Comprobar

1. Si el primer arranque falla por la IP elástica, seguí la sección «Gate EIP» de `specs/009-ec2-rds-test/contracts/deployment.md`.
2. Por SSM (bash): `systemctl is-active medicia.service medicia-extractor.service`, `curl -s http://127.0.0.1:8081/ping` y `sudo iptables -S DOCKER-USER` (tiene que figurar la regla `DROP` de `docker0`).
3. Memoria (bash): `free -m` y `sudo docker stats --no-stream`. Si queda poca, avisá antes de la demo: pasar a `t3.medium` no es cambiar un valor, requiere cambios de código y de la política del operador.
4. En `https://medicia.duckdns.org`: subí un PDF anonimizado y comprobá que se ve el trazado.

## 8. Encender y apagar SHD

En `infra/environments/dev/variables.tf`, entrada `shd`, poné `enabled = true` y aplicá **siempre con los dos tfvars** (sin el de la demo, el plan propone destruirla):

```powershell
terraform -chdir=infra/environments/dev plan -var-file='<base-dev.tfvars>' -var-file='<demo.tfvars>' -out='<shd.tfplan>'
terraform -chdir=infra/environments/dev apply '<shd.tfplan>'
```

El plan tiene que agregar **un `aws_sagemaker_endpoint` y nada más**. Tarda entre 5 y 10 minutos y **desde ahí cobra 0,089 USD por hora**. Con SHD apagado, el análisis termina como fallido.

Para apagar: `enabled = false` y los mismos dos comandos (el plan solo destruye ese punto). Después:

```powershell
aws sagemaker list-endpoints --region sa-east-1
```

La lista tiene que quedar vacía. No commitees `enabled = true`.

## Volver atrás

En este orden:

1. Apagá SHD (paso 8).
2. **Administrador:** en `demo_runtime`, volvé al `release_key` anterior y quitá `pdf_extractor`; plan y apply de `bootstrap`.
3. **Operador, enseguida:** en el tfvars de la demo, poné los `release_key` y `release_sha256` anteriores y quitá `extractor_image`; plan y apply. Vuelve a reemplazar la EC2.

Los repositorios, el artefacto y el modelo pueden quedar: apagados no cobran por hora.
