# Tasks: Modelo SHD de cardiopatía estructural (etapa local)

**Input**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md), [contracts/](contracts/), [quickstart.md](quickstart.md)

**Tests**: incluidos. La constitución los exige (80 % de líneas en el código nuevo o modificado y rechazo entre clínicas). Escribirlos antes de la implementación y verificar que fallan.

**Reglas para todas las tareas**:

- No ejecutar `git commit`, comandos de Prisma ni Terraform. No hacen falta migraciones.
- No leer `.env*`. No usar datos reales de pacientes. El PDF de prueba, el paquete del modelo y las fuentes del lector no se copian al repositorio ni se versionan.
- No imprimir ni registrar señal, mediciones, puntajes ni identidad.
- `<ML>` es `C:\Facultad\MedicIA-ml\shd-local\` (fuera de este repositorio). `<PAQUETE>` es `C:\Users\gonza\Downloads\SHD-modelo-congelado-local\`, que no se modifica.

## Phase 1: Setup

- [X] T001 [Responsable] Entregar un PDF con formato del instituto (3×4 con tira V1), sintético o anonimizado (sin nombre, ID, fecha ni institución, tampoco en el nombre del archivo), e indicar su ruta fuera del repositorio
- [X] T002 Crear `<ML>` bajo control de versiones en `medicia-ml` (los commits los hace el responsable; ignorar `reader\`, el entorno virtual y todo PDF o archivo exportado), con un entorno virtual de Python 3.11 e instalar `<PAQUETE>\requirements.txt` más PyMuPDF 1.26.7 y Pydantic 2.12.5; confirmar antes con el responsable por el tamaño de la descarga
- [X] T003 Obtener en `<ML>\reader\` las fuentes del lector en el commit `4ff99ce97a42ff32a47268996f3cedcdabe70c1c`, con el origen y la lista de 21 archivos que define `scripts/pdf-e022-local/prepare-source.mjs`, sin ejecutar su preparación completa ni requerir archivos de E022

## Phase 2: Foundational (bloqueante)

**Purpose**: comprobar que el PDF sirve (FR-012, research R1) y dejar los dos servicios locales andando.

- [X] T004 Escribir `<ML>\check_pdf.py`: pasa el PDF de T001 por `extract()` de `runtime/pdf-e022/extractor.py` y luego por `AdaptadorInstituto.convertir_lote` de `<PAQUETE>\modelo_hvi\adaptadores\instituto.py`; muestra solo formas, aceptación o el código de rechazo; con la opción `--export <carpeta fuera del repositorio>` guarda `ecg_adaptada.npy` `[24,2500]` y `variables.json` (fuera de rango como `null`) para `entrega_predecir.py --adaptada`
- [X] T005 Ejecutar T004 y registrar el resultado en `specs/013-modelo-shd-local/research.md` (R1)

> **COMPUERTA**: si T005 rechaza el PDF, detenerse acá, informar la causa y replanificar. No empezar la Phase 3.

- [X] T006 Armar la imagen del extractor con `runtime/pdf-e022/Dockerfile`, usando `--build-context e022base=docker-image://python:3.11-slim`; levantarla en `127.0.0.1:18081`, comprobar `GET /ping` y documentar los comandos o el bloqueo en `specs/013-modelo-shd-local/research.md` (R7)
- [X] T007 Escribir `<ML>\serve.py` según [contracts/shd-inference.md](contracts/shd-inference.md): al arrancar usa `cargar_candidato` y compara `formato_unico.py` e `instituto.py` con `adaptador_shas` de `protocolo.json` y `shd01.py` con `d4b62062541721549aa7968d500d3ac2acf9c1031d13b7e1e4d1443a7fe47226`, y no escucha si algo difiere; informa en cada 200 `model_sha256`, `preprocessing_sha256` y `protocol_sha256` de lo que cargó; antes de puntuar pasa a faltante todo valor fuera de rango (edad mayor que 0 y hasta 120; frecuencia 15–300; PR 50–500; QRS 30–300; QTc 150–800) y lo incluye en `missing_fields`; escucha solo en `127.0.0.1:18082` con `GET /ping` y `POST /invocations` (cuerpo de hasta 2 MiB, 5000 muestras por 12 derivaciones, `sex` 0/1/null); convierte con `AdaptadorInstituto` (versión de extractor 2, 500 Hz) y `armar_entrada`, transforma las seis variables con `transformar` y puntúa con `predecir`; responde 200, 422 o 503 con los esquemas exactos del contrato y no registra cuerpos ni puntajes
- [X] T008 Probar `<ML>\serve.py` en `<ML>\test_serve.py` con señal sintética: puntaje igual al de `<PAQUETE>\entrega_predecir.py --adaptada` (diferencia menor a 0,0001), `missing_fields`, cada límite de rango, las tres huellas en la respuesta, cada motivo 422 y negativa a arrancar con una copia alterada de `preprocesamiento.json` o de `shd01.py`

**Checkpoint**: PDF compatible y servicios verificados por separado.

## Phase 3: User Story 1 - SHD en el informe de un ECG en PDF (Priority: P1) 🎯 MVP

**Goal**: el análisis integrado de un estudio PDF incluye el puntaje de SHD con su procedencia.

**Independent Test**: con los dos servicios en marcha, cargar el PDF, pedir el análisis y ver el puntaje de SHD en el informe, con E022 sin configurar.

### Tests

- [X] T009 [P] [US1] Ampliar `tests/unit/modules/analyses/domain/unified-report.test.ts`: `capabilities.shd` y `components.shd` opcionales al leer; documentos sin `shd` siguen válidos; `components.shd` existe si y solo si `shd` está `AVAILABLE`; `score` finito entre 0 y 1; `missingFields` sin repetidos; `protocolSha256` de 64 hex; `coverage` `COMPLETE` solo si aportan todos los declarados
- [X] T010 [P] [US1] Ampliar `tests/unit/modules/analyses/application/request-integrated-analysis.test.ts`: tres componentes en paralelo sin perder resultados, solo SHD disponible, ninguno disponible, falla de SHD con informe parcial y entrada rechazada como `INPUT_REJECTED`
- [X] T011 [P] [US1] Crear `tests/unit/modules/analyses/infrastructure/http-shd-inference.test.ts`: cuerpo con `sex` 0/1/null, mapeo de 200, 422, 404, 503, tiempo agotado, esquema inválido, respuesta mayor a 4 KiB, huellas incorrectas en la configuración o en la respuesta (`INTERNAL`, sin puntaje) y HTTP fuera de loopback; y crear `tests/unit/modules/analyses/infrastructure/create-raw-ecg-inference.test.ts` para las combinaciones de configuración (ninguna, solo E022, solo SHD, ambas)
- [X] T012 [P] [US1] Ampliar `tests/unit/app/studies/unified-report.test.tsx` e `integrated-analysis-section.test.tsx` según [contracts/report-presentation.md](contracts/report-presentation.md): sección «Cardiopatía estructural», SHD y `shd` de EchoNext al mismo nivel, variables faltantes, sin alerta ni umbral, informe anterior sin cambios y textos sin la palabra diagnóstico en sentido afirmativo
- [X] T013 [P] [US1] Ampliar `tests/integration/analyses/integrated-analysis.test.ts` y `pdf-integrated-access.test.ts`: persistencia del componente `shd`, vencimiento, lectura de un documento anterior y rechazo desde otra clínica; y crear `tests/e2e/study-shd-report.spec.ts` con el recorrido de pedir el análisis y ver SHD en el informe usando extracción e inferencia simuladas explícitas, siguiendo el patrón que usen las pruebas de PDF existentes Verificado por el responsable (2026-12-15).

### Implementación

- [X] T014 [US1] En `src/modules/analyses/domain/unified-report.ts` agregar la clave `shd` (opcional en `capabilities` y `components`) sin cambiar `ecg-unified.v1`; `result` estricto: `target` = `shd_moderate_or_greater`, `score` finito 0–1, `missingFields` subconjunto sin repetidos de `age_at_ecg`, `sex`, `ventricular_rate`, `pr_interval`, `qrs_duration`, `qt_corrected`, y `protocolSha256` de 64 hex; `coverage` `COMPLETE` cuando contribuyen todos los declarados
- [X] T015 [US1] En `src/modules/analyses/application/ports/out/raw-ecg-inference.ts` y `application/use-cases/request-integrated-analysis.ts` sumar `shd` a las capacidades y a `COMPONENTS`, y subir `MAX_CAS_ATTEMPTS` de 6 a 8 actualizando su comentario; en el mismo paso, que `shd` quede opcional en el puerto para que E022 siga igual; la combinación de modelos (T019) siempre la declara
- [X] T016 [US1] En `src/modules/analyses/infrastructure/repositories/prisma-analysis-repository.ts` incluir `shd` en `COMPONENTS` y en el vencimiento, derivando los tipos de componente del dominio en lugar de `e022`
- [X] T017 [US1] Extraer a `src/modules/analyses/infrastructure/adapters/raw-ecg-http.ts` la validación y el armado del cuerpo y el transporte acotado de `http-raw-ecg-inference.ts`, sin cambiar el comportamiento de E022 (sus pruebas actuales pasan sin tocarlas)
- [X] T018 [US1] Crear `src/modules/analyses/infrastructure/adapters/http-shd-inference.ts` según el contrato: `modelName` `shd-fusion`, `modelVersion` `sha256:4438484a85ab405cabd24e084791a88a7154436b2bda016df62c8c007f0c737b`, `preprocessingReference` `sha256:f09ae6e7a16f25683d9ed754dc2caa38ead053ea3e264b2ceb2f06ed6d9c972e`, `protocolSha256` `39c513c29962a47ef2b210b4379d9ba7130ee789348e0e806c12f66a74747d64`; rechazar con `INTERNAL` si `model_sha256`, `preprocessing_sha256` o `protocol_sha256` de la respuesta difieren de esas huellas; `missing_fields` pasa a `missingFields`
- [X] T019 [US1] En `src/modules/analyses/infrastructure/adapters/create-raw-ecg-inference.ts` combinar los adaptadores configurados (`SHD_INFERENCE_ENDPOINT`, `SHD_MODEL_SHA256`, `SHD_PREPROCESSING_SHA256`): cada modelo sin configuración queda `NOT_AVAILABLE` (`SHD_NOT_CONFIGURED`, `E022_NOT_CONFIGURED`) y devuelve `null` solo si no hay ninguno
- [X] T020 [US1] Leer la guía aplicable de `node_modules/next/dist/docs/` y actualizar `src/app/(dashboard)/_studies/_components/analysis/unified-report.tsx` según [contracts/report-presentation.md](contracts/report-presentation.md), usando tokens semánticos y filtrando «Función ventricular» a `echonext` y `e022`
- [X] T021 [US1] Generalizar los textos que solo nombran a E022 en `src/app/(dashboard)/_studies/_components/analysis/integrated-analysis-section.tsx` y `src/app/(dashboard)/_studies/_lib/study-messages.ts`, y ajustar sus pruebas
- [X] T022 [US1] [Responsable] Agregar las tres variables `SHD_*`, sin valores secretos, a `.env.example` y a la configuración local Verificado por el responsable (2026-12-15).

**Checkpoint**: la historia funciona y sus pruebas pasan.

## Phase 4: Polish

- [X] T023 [P] Actualizar `memory/architecture.md` y `memory/project-structure.md` con el componente SHD, el servicio externo local y los adaptadores nuevos
- [X] T024 Ejecutar `npm run check` y `npm run test:e2e`; confirmar cobertura de al menos 80 % en el código nuevo o modificado
- [X] T025 Recorrer los 10 escenarios de [quickstart.md](quickstart.md) con la skill `next-dev-loop`, revisando el informe en móvil y escritorio y en claro y oscuro; registrar lo no verificado en `specs/013-modelo-shd-local/quickstart.md`
- [X] T026 Revisar los cambios con la skill `review-changes` y corregir los hallazgos

## Dependencies & Execution Order

- T001 → T004. T002 y T003 → T004 → T005 (**compuerta**).
- T006 y T007 después de la compuerta; T007 → T008.
- T009–T013 antes de T014–T021.
- T014 → T015 → T016. T014 → T017 → T018 → T019. T014 → T020 → T021.
- T022 antes de T025. Phase 4 al final.

## Parallel Opportunities

- T002 y T003 no dependen de T001.
- T009 a T013 tocan archivos distintos.
- Después de T014, la persistencia (T016), el adaptador (T017–T019) y la interfaz (T020–T021) pueden avanzar por separado.

## Implementation Strategy

El MVP es la única historia. Primero la compuerta: es corta y decide si el resto vale la pena tal como está planificado. Después los servicios, el núcleo, el adaptador y la interfaz. La integración puede desarrollarse y probarse con inferencia simulada aunque T006 quede bloqueada, pero sin T006 no hay recorrido real ni se cumple SC-007.
