# Plan: PDF y SHD en la demo desplegada

## Estado actual (verificado en el repositorio)

- La EC2 es `t3.small` (2 GB), con Node y nginx por `user_data`, sin Docker. Cambiar `user_data` **reemplaza la instancia**.
- El rol de ejecución de SageMaker y su límite solo permiten descargar la imagen de `medicia-dev-echonext-mini`.
- El módulo del host ya acepta puntos de inferencia adicionales (`additional_endpoint_arns`, hoy vacío).
- La app solo admite HTTP en loopback en desarrollo y pruebas.

## Diseño

### SHD en SageMaker (`medicia-ml`, carpeta `shd/`)

- Imagen propia con Python 3.11, las versiones de `requirements.txt` del paquete y un servidor con el contrato de SageMaker (`/ping`, `/invocations`, puerto 8080). Parte de `shd-local/serve.py`, que ya valida y puntúa.
- `model.tar.gz` contiene el paquete congelado completo (código y pesos), armado por un script. Las huellas quedan fijadas en la imagen y el servidor no arranca si difieren. Nada del paquete se versiona.
- Catálogo: entrada `shd`, `ml.t2.medium`, `enabled = false`, sin salida a internet, como EchoNext-Mini.

### Extractor en la EC2

- Imagen en un repositorio ECR propio (`medicia-dev-pdf-extractor`), armada con las fuentes del lector fuera del repositorio.
- En el host: Docker y un servicio `systemd` que la corre fijada por digest, publicada solo en `127.0.0.1:8081`, de solo lectura, sin capacidades y con límite de memoria.
- Si el extractor falla, la aplicación sigue atendiendo.

### Aplicación

- Adaptador de SHD por `InvokeEndpoint`, con las mismas validaciones de huellas. Se elige con `SHD_SAGEMAKER_ENDPOINT_NAME`; el adaptador HTTP queda para local.
- Un 422 del contenedor llega como `ModelError`: se traduce a entrada rechazada.
- Nueva variable explícita `PDF_EXTRACTION_ALLOW_LOOPBACK=1` para permitir HTTP **solo en loopback** en producción. Solo vale para el extractor.

### Infraestructura

| Cambio | Quién lo aplica |
|---|---|
| Límites de permisos (SageMaker: repositorio de SHD; EC2: leer la imagen del extractor e invocar SHD) en `bootstrap` | Administrador |
| Dos repositorios ECR, rol de ejecución, entrada `shd` del catálogo | Responsable |
| Host: Docker, servicio del extractor, permisos, variables de la app | Responsable |

## Riesgos

- **Reemplazo de la EC2**: unos minutos sin servicio y nuevo certificado. RDS, S3, secretos e IP elástica se conservan.
- **`user_data`** tiene un tope de 16 KB comprimido: hay que comprobar que el servicio nuevo entra.
- **Memoria**: 2 GB para app, nginx, Docker y extractor. Se mide; si no alcanza, se propone `t3.medium`.
- **Presupuesto**: SHD encendido cuesta 0,089 USD/h; la alerta es de 20 USD.

## Constitution Check

- Inferencia en SageMaker, infraestructura en Terraform y código del modelo fuera del repositorio: cumple.
- Terraform `apply`, subida de imágenes y despliegue los ejecuta el responsable.
- **Pendiente (principio VI)**: plazo de conservación antes de cargar datos reales.
