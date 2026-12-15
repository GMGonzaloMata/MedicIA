# Research: E022 en la demo

Todo lo de abajo se comprobó en el repositorio, en la carpeta local `medicia-ml/e022-local` o con la imagen local. Nada se probó en AWS.

## R1. Cómo se sirve E022

- **Decisión**: un punto de inferencia de SageMaker propio, `medicia-dev-e022`, igual que SHD.
- **Razón**: es lo que pide la especificación y reutiliza el catálogo de modelos, el rol y la forma de encender y apagar.
- **Alternativas**: correrlo en la EC2 junto al extractor (sin costo por hora, pero 2 GB de memoria compartidos y otra forma de operar); un solo punto para varios modelos (cambia los contratos de SHD).

## R2. Imagen y artefacto

- **Decisión**: subir a ECR la imagen verificada `pfg-e022-sagemaker:pilot-1` (ID `sha256:a75ab8b1…`) como `medicia-dev-e022:0.1.0`, sin reconstruirla, y el `model.tar.gz` original a `e022/0.1.0/`.
- **Razón**: ya cumple el contrato de SageMaker (`/ping`, `/invocations`, puerto 8080). `inference.py` comprueba las huellas de `net1d.py`, los pesos y la cabeza antes de cargar. No hace falta tocar `medicia-ml`.
- **Evidencia**: prueba local con 2 CPU y 4 GB: lista en 13,1 s, 443 MiB, 200 con señal sintética, 422 sin datos observados, sin registros. `local-verification.json` declara paridad (tolerancia 1e-6) con un PDF real en el equipo de quien armó el paquete.
- **Alternativa**: reconstruir desde el Dockerfile (cambiaría la imagen verificada).

## R3. Trazabilidad

- **Decisión**: la versión del modelo es `sha256:a453f8cb…` (huella de `model.tar.gz`) y el preprocesamiento `sha256:243cdfaa…`, fijados en la app como hoy.
- **Límite**: a diferencia de SHD, la respuesta de E022 no trae huellas. La app no puede comprobar en cada respuesta qué pesos corrieron. Lo garantizan la comprobación de huellas al arrancar la imagen, las etiquetas inmutables de ECR y verificar el hash del artefacto antes de subirlo (paso de la guía).
- **Alternativa**: cambiar el servidor para devolver huellas (obliga a reconstruir y volver a verificar la imagen).

## R4. Entrada desde el PDF

- **Decisión**: sin cambios. El extractor entrega `mortara-extraction.v1` y `rawEcgBody` arma el mismo cuerpo que ya usan E022 por HTTP y SHD.
- **Razón**: el cuerpo (`waveform_uv`, `observed`, seis variables) es el que valida `inference.py`. La imagen del extractor de la demo no depende de qué modelos estén configurados.

## R5. Elección del adaptador

- **Decisión**: `E022_SAGEMAKER_ENDPOINT_NAME` para la demo; `E022_INFERENCE_ENDPOINT` y sus dos huellas para local. Con las dos formas configuradas no se elige ninguna, como en SHD.
- **Razón**: mismo criterio que la especificación 015.

## R6. Código compartido con SHD

- **Decisión**: extraer de `sagemaker-shd-inference.ts` la invocación común (plazo, errores, registro) y que cada modelo aporte solo su contrato de respuesta.
- **Razón**: con dos consumidores reales, duplicar el manejo de errores es el riesgo mayor.
- **Alternativa**: copiar el adaptador.

## R7. Permisos

- **Decisión**: agregar el repositorio `e022` al rol de ejecución de SageMaker y a su límite; agregar el punto `e022` al rol de la EC2 y a su límite. El límite de la demo pasa de 2 a 3 puntos exactos como máximo, sin comodines.

## R8. Orden de publicación

- **Decisión**: la misma secuencia de `DEPLOY-PDF-SHD.md`: repositorio y rol, imagen y artefacto, paquete de la app, límites (administrador) y host. Aplicar el host **reemplaza la EC2**, porque cambian sus variables de entorno.

## Sin verificar

- E022 con un PDF en este equipo, y su comparación con el código de investigación.
- Latencia en `ml.t2.medium` frente al plazo de 30 s.
- Que la autoridad sobre el paquete permita desplegarlo (la confirma el responsable).
