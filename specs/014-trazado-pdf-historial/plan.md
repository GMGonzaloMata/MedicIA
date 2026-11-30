# Plan (versión corta)

Por pedido del responsable se omiten `clarify` y `analyze`.

## Imagen del trazado

- El extractor (`runtime/pdf-e022/extractor.py`) suma `POST /render`: mismo pedido que `/extract`, responde `{contract: "mortara-trace.v1", pngBase64}`.
- Recorta al marco de la cuadrícula. Rechaza (422) si no hay exactamente un marco, si dentro hay texto distinto de los nombres de derivación, si falta alguno, o si la página tiene imágenes, anotaciones u objetos incrustados.
- `studies`: puerto de renderizado, caso de uso que autoriza antes de leer el archivo y adaptador HTTP (dirección derivada de `PDF_EXTRACTION_ENDPOINT`).
- La página embebe la imagen desde el servidor (`data:`), sin rutas nuevas. El original no llega al navegador. La imagen no se guarda.
- Se elimina el visor de derivaciones de PDF.

## Historial

- `analyses`: consulta por clínica y estudio, y caso de uso que autoriza y vence pedidos abandonados. Devuelve fecha, solicitante y estado, sin resultados.
- La página muestra la lista junto al informe y, sin `analysisId`, selecciona el más reciente.
- Sin migraciones.

## Constitution Check

Sin violaciones: autorización y clínica desde el contexto autenticado, prueba de rechazo entre clínicas y datos externos validados.
