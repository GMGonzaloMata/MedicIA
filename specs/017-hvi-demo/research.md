# Research: HVI en la demo

Todo lo de abajo se comprobó en el repositorio, en `medicia-ml/hvi-local` o con las imágenes locales. Nada se probó en AWS.

## R1. HVI como componente del informe

- **Decisión**: sumar `hvi` a `COMPONENT_KEYS`, a las capacidades (opcional) y a los componentes (opcional) de `ecg-unified.v1`, con resultado `{target: "lvwt_gte_13_flag", score: 0..1}`. Misma versión de esquema.
- **Razón**: es lo que se hizo con SHD (013): los informes guardados antes no tienen la clave y se leen igual; los nuevos la llevan. No hay migración.
- **Alternativa**: `ecg-unified.v2` (obliga a convivir dos versiones sin necesidad).
- **Cobertura**: «completo» exige todos los modelos que declara el pedido. Como EchoNext-Mini no está disponible para PDF, hoy el informe de un PDF ya es «parcial»; HVI no cambia eso.

## R2. Servicio, imagen y artefacto

- **Decisión**: subir a ECR la imagen verificada `pfg-hvi-sagemaker:pilot-1` (ID `sha256:770f23e3…`) como `medicia-dev-hvi:0.1.0`, sin reconstruirla, y el `model.tar.gz` original (`sha256:20b0b768…`) a `hvi/0.1.0/`.
- **Razón**: ya cumple el contrato de SageMaker (`/ping`, `/invocations`, 8080). `inference.py` comprueba las huellas de `net1d.py`, los pesos y la cabeza (`hvi_model.npz`) antes de cargar.
- **Evidencia**: paridad con el `FounderHead` del cuaderno (diferencia máxima 2,4e-7 en 200 casos; 3,8e-8 con el respaldo real), contenedor 200/422/422 y un PDF real puntuado por las imágenes de HVI y E022 en este equipo.
- **Un punto por modelo**: no se comparte contenedor con E022 (cambia contratos y mezcla trazabilidad).

## R3. Trazabilidad

- **Decisión**: versión del modelo `sha256:20b0b768…` (huella de `model.tar.gz`); preprocesamiento `sha256:4d8e3229…` (huella de `contract.json` del paquete, que fija máscara, estadísticos y protocolo `E018-founder-only-v1`). Ambos se declaran en la app como en E022.
- **Límite**: la respuesta no trae huellas. Lo garantizan la comprobación al arrancar la imagen, las etiquetas inmutables de ECR y verificar el hash del artefacto antes de subirlo (paso de la guía).
- **Nota**: `hvi_model.npz` no se reproduce bit a bit al exportarlo; se conserva el archivo exacto de `ModeloHVI` en el paquete.

## R4. Contrato y rechazos

- **Decisión**: mismo cuerpo que E022 (`rawEcgBody`). Respuesta 200 con `model: "hvi-combined"`, `target: "lvwt_gte_13_flag"`. Rechazos 422 reconocidos: los de E022 más `missing_sex` ([contrato](contracts/hvi-inference.md)).
- **Razón**: FR-009. El sexo ausente es una entrada rechazada (`INPUT_REJECTED`), sin resultado y sin afectar a los demás.

## R5. Elección del adaptador

- **Decisión**: `HVI_SAGEMAKER_ENDPOINT_NAME` para la demo; `HVI_INFERENCE_ENDPOINT` y sus dos huellas para local. Con las dos configuradas no se elige ninguna, como en SHD y E022. La factoría actual ya solo exige uno de los modelos.

## R6. Presentación

- **Decisión**: una sección propia, «Grosor de la pared ventricular», con el indicador «Puntuación de investigación para posible hipertrofia (pared ≥ 13 mm)», el modelo y su versión, la advertencia de que es exploratoria, no calibrada y sin validación clínica, y el texto «El modelo completa internamente los datos ausentes.». Sin porcentaje ni medidor de riesgo; el valor es la puntuación como en E022.
- **Razón**: FR-005 y SC-006; no se mezcla con la sección de función ventricular ni con la de cardiopatía estructural.
- **EchoNext-Mini**: su hallazgo de engrosamiento (13 mm o más) sigue donde está; no entra en esta especificación.

## R7. Permisos

- **Decisión**: agregar el repositorio `hvi` al rol de ejecución de SageMaker y a su límite; agregar el punto `hvi` al rol de la EC2 y a su límite. El límite de la demo pasa de 3 a 4 puntos exactos como máximo (EchoNext, SHD, E022, HVI), sin comodines.

## R8. Orden de publicación

- **Decisión**: la secuencia de `DEPLOY-PDF-E022.md`: repositorio y rol, imagen y artefacto, paquete de la app, límites (administrador) y host. Aplicar el host **reemplaza la EC2**.
- **Mitigación**: si E022 aún no se desplegó, hacerlo todo en una sola pasada; la guía de HVI lo indica.

## Sin verificar

- HVI y E022 en la demo, y su comparación con el equipo local.
- Latencia en `ml.t2.medium` frente al plazo de 30 s.
- Que la autoridad sobre el paquete y los datos de entrenamiento permita desplegarlo (la confirma el responsable).
