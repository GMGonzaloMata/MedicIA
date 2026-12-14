# Sesión de Claude Code — 2026-11-26

Transcripción depurada: se conservan los pedidos y las respuestas; de cada herramienta se indica solo su uso, sin la salida. Se reemplazaron datos personales, credenciales y rutas locales.

**Usuario:** [imagen adjunta omitida]

**Usuario:**

Actualmente tengo el siguiente consumo en aws: Ahora no voy a mostrar mi proyecto hasta el 23 de diciembre. De momento quiero dejar el servicio deployado por si quieren entrar a la url y ver que anda, por más que no puedan hacer nada ya que si se crean cuenta no estarian vincualados a una clinica. Pero lo que pueda dar de baja hasta la fecha como el modelo y algun otro servicio, demoslo de baja ahora para que no me siga consumiendo

- _Herramienta: Bash — Show pending infra diff and list infra files_
- _Herramienta: Bash — Read dev environment Terraform and deploy docs_
- _Herramienta: Bash — Check AWS identity and SageMaker resources_
- _Herramienta: Bash — Find cost-relevant settings in demo modules_
**Asistente:**

No pude entrar a AWS para ver qué está corriendo, porque la sesión del CLI venció (`aws login`). Lo que sigue sale de leer el Terraform del repo y del gráfico de costos.

## Qué conviene apagar

**SageMaker (~6 USD, lo más caro).** El punto de inferencia de EchoNext-Mini (`ml.t2.medium`) cobra 0,089 USD por hora, unos 2,1 USD por día. Si sigue prendido hasta el 23 de diciembre suma unos 57 USD. En el repo ya está apagado (`enabled = false` en [variables.tf](infra/environments/dev/variables.tf), commit `2516101`). Pero si después de ese commit no corriste un apply, en AWS todavía existe. Para bajarlo:

```powershell
aws login
aws sagemaker list-endpoints --region sa-east-1        # si aparece medicia-dev-echonext-mini, sigue cobrando
terraform -chdir=infra/environments/dev plan -var-file='<base-dev.tfvars>' -var-file='<demo.tfvars>' -out='apagar-modelo.tfplan'
```

En el plan solo tendrían que destruirse `aws_sagemaker_endpoint` y `aws_sagemaker_endpoint_configuration`. Rechazalo si toca la EC2, RDS, Cognito o los buckets. Si está bien, aplicalo:

```powershell
terraform -chdir=infra/environments/dev apply 'apagar-modelo.tfplan'
```

Los comandos de Terraform que modifican infraestructura los tenés que correr vos, según las reglas del proyecto. El modelo, la imagen en ECR y el artefacto en S3 cuestan centavos y no se tocan, así que para la demo alcanza con volver a poner `enabled = true` y aplicar.

Revisá también en la consola de SageMaker que no quede nada más corriendo: un dominio o una app de Studio, o una notebook instance. Si queda algo, cobra aparte.

## Qué no conviene apagar si querés que la URL ande

- **RDS (`db.t4g.micro`, ~2,3 USD):** la app la necesita para el login y el registro. Ya está en la clase más chica. Se podría detener, pero AWS la vuelve a prender sola a los 7 días, y mientras está detenida la app falla.
- **EC2 (`t3.small`) y VPC:** el cargo de VPC es la IP pública. Las dos hacen falta para que la URL responda.
- **Otros:** Secrets Manager (0,40 USD por secreto por mes), S3 y ECR. Son montos chicos.

## Ahorro opcional

Pasar la EC2 de `t3.small` a `t3.micro` ([demo-host/main.tf:237](infra/modules/demo-host/main.tf#L237)) ahorraría unos 0,40 USD por día, unos 11 USD hasta el 23. El riesgo es que la app no entre en 1 GB de RAM y deje de responder. Con el apagado de SageMaker solo, el gasto ya vuelve a unos pocos dólares por semana. Si igual lo querés, preparo el cambio para que lo apliques.

**Usuario:**

ya hice el login, proba ahiora

- _Herramienta: Bash — Check AWS identity and running SageMaker resources_
**Asistente:**

El punto de inferencia sigue prendido (`InService` desde ayer). Me fijo con qué instancia corre y en qué se fue el gasto del mes:

- _Herramienta: Bash — Inspect endpoint instance and month cost by usage type_
- _Herramienta: Bash — Get month cost grouped by usage type_
- _Herramienta: Bash — Top usage costs and daily SageMaker spend_
- _Herramienta: Bash — Month usage costs excluding credits_
- _Herramienta: Bash — Locate tfvars files and check Terraform init_
- _Herramienta: Bash — Inspect tfvars files without sensitive values_
**Asistente:**

`demo-app.tfvars` es el que está en uso (app prendida, `demo-v3`). Corro el plan, que solo lee y no cambia nada:

- _Herramienta: Bash — Run Terraform plan to turn off the model endpoint_
**Asistente:**

Ojo: el plan también reemplaza la EC2, porque el tfvars apunta a `demo-v3` y en AWS está desplegado `demo-v2`. Me fijo qué incluye exactamente:

- _Herramienta: Bash — List planned resource actions and uploaded releases_
**Asistente:**

Para no tocar la demo que está andando, armo un plan que solo apague el modelo:

- _Herramienta: Bash — Create targeted plan that only removes the endpoint_
**Asistente:**

Ya con AWS: el punto de inferencia del modelo sigue prendido y es casi todo lo que estás pagando. Te dejé un plan que borra solo eso. Yo no lo apliqué, porque `terraform apply` lo tenés que correr vos.

## Qué encontré (costos de noviembre por tipo de uso)

| Concepto | USD | ¿Se apaga? |
|---|---|---|
| SageMaker `ml.t2.medium` (EchoNext-Mini) | 6,13 | **Sí**: está `InService` desde el 25/11 a las 15:48 y cobra ~2,15 USD por día |
| RDS `db.t4g.micro` + disco | 2,70 | No, el login y la app lo necesitan |
| EC2 `t3.small` + disco | 2,50 | No, sirve la URL |
| IP pública | 0,34 | No, la usa la URL |
| Secrets Manager, S3 | ~0,13 | No, son centavos |

En SageMaker no hay nada más corriendo: no hay notebooks, dominios de Studio ni jobs. El único consumo es ese punto de inferencia.

## El comando para apagarlo

```powershell
terraform -chdir=infra/environments/dev apply '~/tfplans/apagar-echonext.tfplan'
```

El plan dice `0 to add, 0 to change, 1 to destroy`, y lo único que borra es `aws_sagemaker_endpoint.this["echonext-mini"]`. El modelo, la imagen y el artefacto quedan guardados. Para la demo del 23, volvés a poner `enabled = true` y lo aplicás: tarda unos minutos en arrancar.

Lo limité a ese único recurso (`-target`) a propósito. El plan completo con `demo-app.tfvars` además **reemplazaba la EC2**: el tfvars apunta a `releases/demo-v3.tar.gz`, pero en AWS está desplegada `demo-v2`. El paquete v3 está subido al bucket, pero nunca se aplicó. Si no lo dejás así a propósito, revisalo antes del próximo apply completo.

Después del apply, con todo lo demás andando, el gasto queda en unos 0,30 USD por día, unos 8 USD hasta el 23 de diciembre. Mirando los montos netos, ese gasto parece estar cubierto por créditos.

**Usuario:**

corró el apply nomas entonces y listo?

**Asistente:**

Sí, con eso alcanza. Correlo vos desde tu terminal, porque las reglas del proyecto no me dejan ejecutar `terraform apply`:

```powershell
terraform -chdir=infra/environments/dev apply '~/tfplans/apagar-echonext.tfplan'
```

- **No te va a pedir confirmación**, porque el plan ya está guardado. Lo único que borra es el punto de inferencia del modelo.
- **Si dice que el plan está desactualizado** ("Saved plan is stale"), es que algo cambió en AWS desde que lo armé. Avisame y lo vuelvo a generar.
- **Cuando termine**, decime y confirmo que `aws sagemaker list-endpoints` quede vacío y que la URL de la demo siga andando.

**Usuario:**

listo, ya lo corrí

- _Herramienta: Bash — Verify endpoint removed and demo still running_
- _Herramienta: Bash — Follow redirect to confirm demo page loads_
**Asistente:**

Listo: el punto de inferencia de SageMaker ya no existe en AWS, y la demo sigue andando.

- **SageMaker:** `list-endpoints` volvió vacío, así que dejó de cobrar.
- **EC2:** la misma instancia `i-052a8127f0bd2f804` (`t3.small`) sigue corriendo; no se reemplazó.
- **RDS:** `medicia-dev-demo` está `available`.
- **URL:** https://medicia.duckdns.org carga la pantalla de inicio de sesión (`/sign-in`, respuesta 200).

De acá al 23 de diciembre deberías gastar unos 0,30 USD por día. Los costos de un día se ven en el panel con 24 a 48 horas de demora, así que la barra de SageMaker va a dejar de crecer desde mañana o pasado.

Para la demo, poné `enabled = true` en `echonext-mini` dentro de [variables.tf](infra/environments/dev/variables.tf) y hacé plan y apply. Conviene hacerlo un rato antes, porque tarda unos minutos en arrancar. Antes de ese apply revisá también lo de `demo-v3`: si no apuntás el tfvars a la versión que querés, el plan va a reemplazar la EC2.

