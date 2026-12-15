# Tasks: Indicador de HVI (pared ≥ 13 mm) en la demo desplegada

**Input**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md), [contrato](contracts/hvi-inference.md), [quickstart.md](quickstart.md)

Rutas de adaptadores: `src/modules/analyses/infrastructure/adapters/`. Las pruebas son obligatorias por la constitución (integración externa, 80 % de líneas en el código nuevo o modificado). Modelo de referencia: la especificación 016 (E022) para la infraestructura y la 013 (SHD) para sumar un componente opcional al informe.

## Phase 1: Setup

No hay: sin dependencias ni estructura nuevas.

## Phase 2: Foundational (el informe admite un componente más)

- [X] T001 Sumar `hvi` a `src/modules/analyses/domain/unified-report.ts`: clave en `COMPONENT_KEYS`; capacidad **opcional** `capabilities.hvi` (como `shd`); componente opcional `components.hvi` con resultado `{target: "lvwt_gte_13_flag" (literal), score: número finito entre 0 y 1}` (estricto, sin más campos); creación del pedido, `toProgress`, publicación y tipos. Pruebas en `tests/unit/modules/analyses/domain/unified-report-hvi.test.ts`: un informe guardado sin `hvi` se lee igual y se publica igual; con `hvi` completo, fallido y pendiente; resultado con otro `target` o con campos extra se rechaza; capacidad disponible sin componente (y al revés) se rechaza; el componente nunca se combina ni cambia a los demás. Las pruebas existentes de `unified-report*.test.ts` deben pasar sin cambios
- [X] T002 Aceptar `hvi` en el puerto y en el caso de uso: `src/modules/analyses/application/ports/out/raw-ecg-inference.ts` (capacidades con `hvi` opcional) y `src/modules/analyses/application/use-cases/request-integrated-analysis.ts` (`capabilitiesSchema` con `hvi` opcional). Pruebas en `tests/unit/modules/analyses/application/request-integrated-analysis-hvi.test.ts` con un modelo falso: HVI se ejecuta junto a E022 y SHD y se publica por separado; un rechazo de entrada de HVI lo deja fallido (`INPUT_REJECTED`) y los demás se publican (informe parcial); HVI no configurado figura `NOT_AVAILABLE` y no se simula. Las de `request-integrated-analysis*.test.ts` existentes deben pasar sin cambios

## Phase 3: User Story 1 - Ver el indicador de HVI en el informe (P1) 🎯 MVP

**Prueba independiente**: con un cliente falso, el pedido integrado obtiene el puntaje de HVI junto a SHD y E022, y falla sin resultado cuando HVI no responde o rechaza la entrada.

- [X] T003 [US1] Escribir `tests/unit/modules/analyses/infrastructure/sagemaker-hvi-inference.test.ts` y `http-hvi-inference.test.ts`: puntaje válido (`hvi-combined`, `lvwt_gte_13_flag`), cuerpo sin identificadores y con `sex` 0/1, 422 conocido incluido `missing_sex` (`INPUT_REJECTED`) y desconocido (`INTERNAL`), punto apagado (`MODEL_UNAVAILABLE`), plazo vencido (`TIMEOUT`), respuesta inválida o con otro modelo/objetivo, y componente ajeno; y que el adaptador no escribe nada en consola (FR-008: ni señal, ni mediciones, ni resultado, ni identidad)
- [X] T004 [US1] Crear `src/modules/analyses/infrastructure/adapters/hvi-contract.ts` con las huellas (modelo `20b0b768522670d2cc41ded2e392189d28ea6234d022346e4ae862b627e8e53a`, preprocesamiento `4d8e3229cea05a618fa099f2c424c3b26f3e6089e66a46f090de2a05569043a7`), capacidades, respuesta 200 `{status:"scored", model:"hvi-combined", target:"lvwt_gte_13_flag", score 0..1, research_only:true}` y 422 `{status:"unscored", reason}` con los ocho motivos del contrato (los de E022 más `missing_sex`)
- [X] T005 [US1] Crear `sagemaker-hvi-inference.ts` (sobre `sagemaker-raw-ecg.ts`) y `http-hvi-inference.ts` (sobre `raw-ecg-http.ts`; solo HTTPS o loopback en desarrollo), ambos en `src/modules/analyses/infrastructure/adapters/`; actualizar los comentarios «E022 y SHD» de `sagemaker-raw-ecg.ts` y `raw-ecg-http.ts` para incluir HVI
- [X] T006 [US1] Elegir el adaptador en `src/modules/analyses/infrastructure/adapters/create-raw-ecg-inference.ts`: `HVI_SAGEMAKER_ENDPOINT_NAME` con `AWS_REGION`, excluyente con `HVI_INFERENCE_ENDPOINT` (más sus dos huellas); con las dos formas no se elige ninguna; la factoría sigue habilitada con uno solo de los modelos y la capacidad `hvi` figura `NOT_AVAILABLE` (`HVI_NOT_CONFIGURED`) si falta. Probar las combinaciones junto a las de T003
- [X] T007 [US1] Mostrar HVI en `src/app/(dashboard)/_studies/_components/analysis/unified-report.tsx`: nombre «HVI» en `names`, estado y fallo en el detalle del pedido y en las notas de cobertura, y una sección «Grosor de la pared ventricular» con el indicador «Puntuación de investigación para posible hipertrofia (pared ≥ 13 mm)» (puntuación con el formato de E022, sin porcentaje ni medidor), modelo, versión, la advertencia de que es exploratoria, no calibrada y sin validación clínica, y «El modelo completa internamente los datos ausentes.». Pruebas en `tests/unit/app/studies/unified-report-hvi.test.tsx`: aparece solo cuando hay resultado; nunca dice diagnóstico, probabilidad ni masa indexada; se distingue de E022, SHD y del hallazgo de EchoNext-Mini; un informe sin HVI se ve como antes (las pruebas de `unified-report*.test.tsx` existentes pasan sin cambios)
- [X] T008 [US1] Prueba de integración del pedido con la base de prueba en `tests/integration/analyses/hvi-integrated-analysis.test.ts`, siguiendo `shd-integrated-analysis.test.ts`: guardar y releer un informe con HVI; el aislamiento entre clínicas y pacientes no cambia

## Phase 4: User Story 2 - Encender solo cuando se usa (P2)

**Prueba independiente**: `terraform test` muestra que HVI nace apagado y que encenderlo agrega solo su punto.

- [X] T009 [P] [US2] Agregar el repositorio `medicia-dev-hvi` al límite de SageMaker y el cuarto punto exacto al límite de la demo en `infra/bootstrap/locals.tf`, `sagemaker-boundary.tf` y `demo-boundary.tf` (de 3 a 4 puntos exactos como máximo, sin comodines), con sus pruebas en `infra/bootstrap/tests/sagemaker-boundary.tftest.hcl` y `demo-access.tftest.hcl` (incluido rechazar un quinto punto)
- [X] T010 [P] [US2] Agregar `hvi_endpoint_arn` a `infra/modules/demo-host/variables.tf` y `HVI_SAGEMAKER_ENDPOINT_NAME` en `main.tf` (solo con `extractor_image`; el ARN debe figurar en `additional_endpoint_arns`, ahora máximo 3), con pruebas en `infra/modules/demo-host/tests/host.tftest.hcl` (HVI de otro entorno rechazado, sin permiso de invocación rechazado, cuatro puntos adicionales rechazados)
- [X] T011 [US2] En `infra/environments/dev/main.tf` y `variables.tf`: registro `hvi`, repositorio en el rol de ejecución, entrada `hvi` del catálogo (imagen `.../medicia-dev-hvi:0.1.0`, `hvi/0.1.0/model.tar.gz`, `ml.t2.medium`, `enabled = false`), permiso y ARN al host; pruebas en `infra/environments/dev/tests/catalog.tftest.hcl` y `demo.tftest.hcl` (el catálogo con HVI apagado no agrega puntos encendidos)
- [X] T012 [US2] Actualizar `tests/unit/infra/` si alguna prueba cuenta puntos de inferencia o repositorios (`demo-*.test.ts`, `infra-ci.test.ts`) y ejecutar `npx vitest run tests/unit/infra`

## Phase 5: User Story 3 - Desplegar y volver atrás (P3)

**Prueba independiente**: la guía se sigue de principio a fin y su vuelta atrás deja la demo como antes.

- [X] T013 [US3] Escribir `infra/DEPLOY-PDF-HVI.md` con el orden de research R8, a partir de `DEPLOY-PDF-E022.md`: apply parcial de `module.hvi_registry` y `module.sagemaker_execution_role` (sin él, el plan propone destruir el rol); si E022 aún no se desplegó, hacer E022 y HVI en una sola pasada; subir la imagen verificada de `medicia-ml/hvi-local` (`pfg-hvi-sagemaker:pilot-1`, ID `sha256:770f23e3…`) sin reconstruirla; comprobar el SHA-256 de `model.tar.gz` (`20b0b768…`) y que contiene el `hvi_model.npz` fijado (`758ae9d9…`) y subirlo; paquete nuevo de la app; `bootstrap` (administrador) con los cuatro puntos; apply del host (reemplaza la EC2); comprobaciones de quickstart; encender, apagar y volver atrás; confirmar la autorización del paquete y de los términos de los datos de entrenamiento

## Phase 6: Polish

- [X] T014 [P] Actualizar `memory/architecture.md`, `memory/project-structure.md`, la tabla de modelos de `README.md`, `infra/README.md`, la documentación del uso local (variables `HVI_INFERENCE_ENDPOINT`, `HVI_MODEL_SHA256` y `HVI_PREPROCESSING_SHA256`, junto a las de E022 en `scripts/pdf-e022-local/README.md`, FR-010) y el `Status` de `specs/017-hvi-demo/spec.md`
- [X] T015 Ejecutar `npm run check` con la base de prueba, `terraform fmt -check`, y `validate` y `test` en `infra/bootstrap`, `infra/environments/dev` e `infra/modules/demo-host` (con `init -backend=false` y un `TF_DATA_DIR` temporal); `npm run test:e2e` por el cambio de vista; comprobar que no hay pesos ni artefactos del modelo en `git status` y que el catálogo no expone HVI fuera de `InvokeEndpoint`
- [X] T016 Revisar con la skill `review-changes` y corregir lo que corresponda

## Despliegue (humanos)

- [X] T017 [Responsable] Confirmar la autorización del paquete y de los datos de entrenamiento, y probar HVI en local con un PDF compatible anonimizado; anotar el puntaje. Verificado por el responsable (2026-12-15).
- [X] T018 [Responsable] Crear repositorio y rol, y subir imagen y artefacto (`infra/DEPLOY-PDF-HVI.md`). Verificado por el responsable (2026-12-15).
- [X] T019 [Administrador] Aplicar `bootstrap`. Verificado por el responsable (2026-12-15).
- [X] T020 [Responsable] Publicar el paquete de la app y aplicar el host. Verificado por el responsable (2026-12-15).
- [X] T021 [Responsable] Encender HVI, comparar el puntaje y el tiempo, y apagar. Verificado por el responsable (2026-12-15).

## Dependencias y ejecución

- T001 → T002 (dominio y caso de uso). T003 puede escribirse en paralelo con T004 (las pruebas primero). T004 → T005 → T006. T007 y T008 necesitan T001; T007 no necesita T004 a T006.
- US2 no depende del código de la app: T009 y T010 en paralelo; T011 después de T010; T012 después de T009 a T011.
- T013 necesita US2. T014 a T016 al final; T017 a T021 después de integrar.
- **MVP**: Phase 2 y US1 (HVI funcionando en la app, sin infraestructura). La demo necesita además US2 y US3.
