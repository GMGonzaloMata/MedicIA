# Investigación: Modelo SHD (etapa local)

## R1. Compatibilidad del PDF del instituto (compuerta)

**Decisión**: la primera tarea es probar, fuera de la aplicación, la cadena completa: `extract()` de `runtime/pdf-e022/extractor.py` y después `AdaptadorInstituto` del paquete SHD, sobre un PDF del instituto sintético o anonimizado que no se versiona. No se construye el resto hasta conocer el resultado.

**Se acepta si**: el extractor devuelve las 12 derivaciones a 500 Hz y la máscara decimada coincide exactamente con el esquema 3×4 con tira V1 que exige el adaptador (619 muestras por tramo a 250 Hz).

**Estado**: **superada el 2026-11-29** con un PDF del instituto anonimizado, usando `extract()` del repositorio, el lector en el commit fijado, PyMuPDF 1.26.7 y Python 3.11 en Windows (fuera de Docker y de la aplicación). El extractor aceptó una señal 12×5000 a 500 Hz con las seis variables presentes, y el adaptador produjo una entrada `[24,2500]` finita. No hace falta cambiar el extractor ni el lector.

**Anonimización**: el lector exige la línea de nombre (`…~,`) y la de fecha y hora, y ubica el sexo a continuación de la fecha de nacimiento. Si se borran, rechaza el documento (`PDF_UNSUPPORTED`) o pierde el sexo. Un PDF de prueba debe reemplazarlas por valores ficticios, no eliminarlas.

**No verificado**: otros PDF del instituto; el PDF original trae un error de referencias internas que PyMuPDF toleró.

**Si falla**: el cambio es en el lector externo o en el wrapper. Cambiar de lector modifica `sourceReference`, que hoy está fijado como literal en `raw-ecg-http.ts`; habría que replanificar esa parte.

**Alternativa descartada**: construir primero con PDF sintéticos y probar el formato al final. Contradice FR-012 y puede dejar la integración sin uso real.

## R2. SHD como tercer componente del informe

**Decisión**: agregar la clave `shd` a `capabilities` y `components` del documento `ecg-unified.v1`, **opcional** en ambos para que los informes ya guardados sigan siendo válidos. Los pedidos nuevos incluyen siempre `capabilities.shd`.

**Justificación**: las restricciones SQL de `analyses` solo exigen `schemaVersion = 'ecg-unified.v1'` y que `capabilities` y `components` sean objetos. No hace falta migración ni cliente Prisma nuevo.

**Alternativas descartadas**: `ecg-unified.v2` (exige migración y dos lectores); un análisis SHD separado (la spec pide que sea parte del informe integrado).

**Consecuencias**:

- `coverage` pasa a ser `COMPLETE` cuando aportan todos los componentes declarados en `capabilities`, en lugar del `=== 2` actual. Los informes viejos no cambian.
- `MAX_CAS_ATTEMPTS` está calculado para dos componentes (reclamo, dos inicios, dos finales). Con tres pasa de 6 a 8.
- Los informes anteriores no se recalculan. Para tener SHD se pide un análisis nuevo.
- Código anterior a este cambio no puede leer informes con `shd`. Es aceptable porque la etapa es local.

## R3. Disponibilidad independiente por modelo

**Decisión**: cada componente se habilita con su propia configuración. Basta uno disponible para poder pedir el análisis. Hoy `createRawEcgInference` devuelve `null` si falta E022; pasa a combinar los adaptadores configurados y devuelve `null` solo si no hay ninguno.

**Justificación**: FR-010. En el equipo donde se desarrolla no se encontró la imagen ni los artefactos de E022, así que SHD tiene que poder correr solo.

## R4. Protocolo del servicio de inferencia

**Decisión**: `POST /invocations` en loopback, con el mismo cuerpo que ya recibe E022 (`waveform_uv`, `observed`, `tabular`). El servicio hace la adaptación y la transformación; TypeScript no normaliza ni imputa. Contrato en [contracts/shd-inference.md](contracts/shd-inference.md).

**Justificación**: reutiliza un formato ya validado. La conversión depende del código Python del paquete.

**Alternativa descartada**: enviar el tensor `[24,2500]` armado en TypeScript. Duplicaría el preprocesamiento del modelo en este repositorio.

La validación y el mapeo del cuerpo, y el transporte HTTP acotado, se extraen de `http-raw-ecg-inference.ts` a un módulo compartido: hay dos usos reales.

## R5. Dónde vive el servicio

**Decisión**: fuera de este repositorio, en una carpeta hermana `medicia-ml/shd-local/` (no existe en este equipo). Corre en Windows con Python 3.11 y las versiones de `requirements.txt` del paquete, sin Docker, en `127.0.0.1:18082`.

**Justificación**: la constitución exige el código PyTorch fuera del repositorio. El paquete se usa sin modificarlo.

## R6. Integridad del paquete

**Decisión**: antes de escuchar, el servicio ejecuta `cargar_candidato` (pesos, preprocesamiento, protocolo y `estudio.py`) y además compara `formato_unico.py` e `instituto.py` contra `adaptador_shas` de `protocolo.json`. Si algo difiere, no arranca.

`shd01.py` también se ejecuta (define el orden de las variables) y el protocolo no lo cubre: el servicio fija su huella en `d4b62062541721549aa7968d500d3ac2acf9c1031d13b7e1e4d1443a7fe47226`.

**Verificado el 2026-11-29** sobre la copia en Descargas: las huellas coinciden.

| Archivo | SHA-256 |
|---|---|
| `fusion.pt` | `4438484a85ab405cabd24e084791a88a7154436b2bda016df62c8c007f0c737b` |
| `preprocesamiento.json` | `f09ae6e7a16f25683d9ed754dc2caa38ead053ea3e264b2ceb2f06ed6d9c972e` |
| `protocolo.json` | `39c513c29962a47ef2b210b4379d9ba7130ee789348e0e806c12f66a74747d64` |

## R7. Extractor de PDF en local

**Decisión**: reutilizar `runtime/pdf-e022/Dockerfile` reemplazando la base `e022base` por `docker-image://python:3.11-slim`, con las fuentes del lector en el commit fijado.

**Estado**: **verificado el 2026-11-29**. No se usan los scripts de `scripts/pdf-e022-local/`, que dependen de archivos de E022. El contexto se arma en `medicia-ml/shd-local/extractor-context/` (ignorado por git) con los archivos de `runtime/pdf-e022/`, `tests/unit/runtime/pdf-e022/test_extractor.py` en `tests/`, la carpeta `reader/` y `synthetic_waveform.py`, derivado de `reader/tests/fixtures/pdf_sintetico.py` como lo hace `prepare-source.mjs`. Las 8 pruebas del wrapper pasan y el PDF anonimizado se extrae por HTTP.

```powershell
docker build --build-context e022base=docker-image://python:3.11-slim -t medicia-shd-extractor:local C:\Facultad\MedicIA\medicia-ml\shd-local\extractor-context
docker run -d --name medicia-shd-extractor -p 127.0.0.1:18081:8081 --read-only --tmpfs /tmp --cap-drop ALL --security-opt no-new-privileges --memory 2g --cpus 2 medicia-shd-extractor:local
# Después de la primera vez: docker start medicia-shd-extractor
C:\Facultad\MedicIA\medicia-ml\shd-local\.venv\Scripts\python.exe -I -B C:\Facultad\MedicIA\medicia-ml\shd-local\serve.py --paquete C:\Users\gonza\Downloads\SHD-modelo-congelado-local
```

El lector no declara licencia: sus fuentes y la imagen no se publican ni se versionan.

## R8. PDF cuya señal no sirve para SHD

**Decisión**: si el adaptador rechaza la máscara o la señal, el servicio responde 422 y el componente queda `FAILED` con `INPUT_REJECTED`, sin puntaje.

**Justificación**: la disponibilidad se congela al pedir el análisis y depende de la configuración, no del contenido. La constitución exige registrar la falla como `FAILED`. Se ajustó la redacción de SC-003 y del caso borde de la spec ("falla sin puntaje" en lugar de "no disponible").

## R9. Variables faltantes y procedencia

**Decisión**: el servicio devuelve `missing_fields` con los nombres, no los valores, y la huella del protocolo se guarda en el resultado. `modelVersion` es la huella de los pesos y `preprocessingReference` la de `preprocesamiento.json`. La de `protocolo.json` cubre el código y los adaptadores.

El servicio informa las tres huellas en cada respuesta y el adaptador las compara con las fijadas, para no registrar una versión que no se usó. E022 hoy no lo hace; queda fuera de alcance.

## R10. Mediciones fuera de rango

**Decisión**: el servicio las convierte en faltantes antes de transformar, con los límites de `_RANGO_FISIOLOGICO_IMPOSIBLE` de `instituto.py` (FR-013).

**Justificación**: no descarta un ECG utilizable ni usa un valor claramente erróneo.

**Alternativa descartada**: rechazar el análisis de SHD.
