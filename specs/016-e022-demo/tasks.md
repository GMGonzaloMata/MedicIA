# Tasks: Indicador de FEVI (E022) en la demo desplegada

**Input**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [contrato](contracts/e022-inference.md), [quickstart.md](quickstart.md)

Rutas de adaptadores: `src/modules/analyses/infrastructure/adapters/`. Las pruebas son obligatorias por la constitución (integración externa, 80 % de líneas en el código nuevo o modificado).

## Phase 1: Setup

No hay: sin dependencias ni estructura nuevas.

## Phase 2: Foundational

- [X] T001 Crear `src/modules/analyses/infrastructure/adapters/e022-contract.ts` con las huellas (modelo `a453f8cbcb580f8ff0e591ba90e872931a658d60e0fedb6184d4a619e9583f96`, preprocesamiento `243cdfaa1f71080d38898ee7afa5af153dd1550096f1a5c2a33363ed14e292d9`), capacidades, respuesta 200 `{status:"scored", model:"e022-combined", target:"lvef_lte_45", score 0..1, research_only:true}` y 422 `{status:"unscored", reason}` con los siete motivos del contrato, moviéndolos desde `http-raw-ecg-inference.ts`; las pruebas de `tests/unit/modules/analyses/infrastructure/http-raw-ecg-inference.test.ts` deben pasar sin cambios
- [X] T002 Extraer a `src/modules/analyses/infrastructure/adapters/sagemaker-raw-ecg.ts` la invocación común de `sagemaker-shd-inference.ts` (plazo de 30 s, respuesta de hasta 4096 caracteres, `ModelError` 422 a rechazo de entrada, `MODEL_UNAVAILABLE`, `TIMEOUT`, `INTERNAL`, registro solo con nombre y código) y hacer que SHD la use; `tests/unit/modules/analyses/infrastructure/sagemaker-shd-inference.test.ts` debe pasar sin cambios

## Phase 3: User Story 1 - Ver el indicador de FEVI en el informe (P1) 🎯 MVP

**Prueba independiente**: con un cliente falso, el pedido integrado obtiene el puntaje de E022 junto a SHD, y falla sin resultado cuando E022 no responde.

- [X] T003 [US1] Escribir `tests/unit/modules/analyses/infrastructure/sagemaker-e022-inference.test.ts`: puntaje válido, cuerpo sin identificadores, 422 conocido (`INPUT_REJECTED`) y desconocido (`INTERNAL`), punto apagado (`MODEL_UNAVAILABLE`), plazo vencido, respuesta inválida y componente ajeno
- [X] T004 [US1] Crear `src/modules/analyses/infrastructure/adapters/sagemaker-e022-inference.ts` sobre lo común de T002 y T001
- [X] T005 [US1] Elegir el adaptador en `src/modules/analyses/infrastructure/adapters/create-raw-ecg-inference.ts`: `E022_SAGEMAKER_ENDPOINT_NAME` con `AWS_REGION`, excluyente con `E022_INFERENCE_ENDPOINT`; local sin cambios. Probar las combinaciones en `tests/unit/modules/analyses/infrastructure/sagemaker-e022-inference.test.ts`

- [X] T018 [US1] Mostrar «El modelo completa internamente los datos ausentes.» en el resultado de E022 en `src/app/(dashboard)/_studies/_components/analysis/unified-report.tsx`, con su prueba junto a las de esa vista en `tests/`

## Phase 4: User Story 2 - Encender solo cuando se usa (P2)

**Prueba independiente**: `terraform test` muestra que E022 nace apagado y que encenderlo agrega solo su punto.

- [X] T006 [P] [US2] Agregar el repositorio `medicia-dev-e022` al límite de SageMaker y el tercer punto exacto al límite de la demo en `infra/bootstrap/locals.tf`, `sagemaker-boundary.tf` y `demo-boundary.tf` (de 1 a 3 puntos, sin comodines), con sus pruebas en `infra/bootstrap/tests/sagemaker-boundary.tftest.hcl` y `demo-access.tftest.hcl`
- [X] T007 [P] [US2] Agregar `e022_endpoint_arn` a `infra/modules/demo-host/variables.tf` y `E022_SAGEMAKER_ENDPOINT_NAME` en `main.tf` (solo con `extractor_image`; el ARN debe figurar en `additional_endpoint_arns`, máximo 2), con pruebas en `infra/modules/demo-host/tests/host.tftest.hcl`
- [X] T008 [US2] En `infra/environments/dev/main.tf` y `variables.tf`: registro `e022`, repositorio en el rol de ejecución, entrada `e022` del catálogo (imagen `.../medicia-dev-e022:0.1.0`, `e022/0.1.0/model.tar.gz`, `ml.t2.medium`, `enabled = false`), permiso y ARN al host; pruebas en `infra/environments/dev/tests/catalog.tftest.hcl` y `demo.tftest.hcl`

## Phase 5: User Story 3 - Desplegar y volver atrás (P3)

**Prueba independiente**: la guía se sigue de principio a fin y su vuelta atrás deja la demo como antes.

- [X] T009 [US3] Escribir `infra/DEPLOY-PDF-E022.md` con el orden de research R8: apply parcial de `module.e022_registry` y `module.sagemaker_execution_role`; aclarar que tras `bootstrap` se aplica el host enseguida (un reinicio en el medio deja la demo caída); subir la imagen verificada (ID `sha256:a75ab8b1…`) sin reconstruirla; comprobar el SHA-256 de `model.tar.gz` y subirlo; paquete nuevo de la app; `bootstrap` (administrador) con los tres puntos; apply del host (reemplaza la EC2); comprobaciones de quickstart; encender, apagar y volver atrás; confirmar la autorización del paquete

## Phase 6: Polish

- [X] T010 [P] Actualizar `memory/architecture.md`, `memory/project-structure.md`, la tabla de modelos de `README.md` y el `Status` de `specs/016-e022-demo/spec.md`
- [X] T011 Ejecutar `npm run check` con la base de prueba, `terraform fmt -check`, y `validate` y `test` en `infra/bootstrap`, `infra/environments/dev` e `infra/modules/demo-host` (con `init -backend=false` y un `TF_DATA_DIR` temporal); `npm run test:e2e` por el cambio de vista; comprobar que no hay pesos ni artefactos del modelo en `git status` y que el catálogo no expone E022 fuera de `InvokeEndpoint`
- [X] T012 Revisar con la skill `review-changes` y corregir lo que corresponda

## Despliegue (humanos)

- [X] T013 [Responsable] Confirmar la autorización del paquete y probar E022 en local con un PDF compatible anonimizado; anotar el puntaje. Verificado por el responsable (2026-12-15).
- [X] T014 [Responsable] Crear repositorio y rol, y subir imagen y artefacto (`infra/DEPLOY-PDF-E022.md`). Verificado por el responsable (2026-12-15).
- [X] T015 [Administrador] Aplicar `bootstrap`. Verificado por el responsable (2026-12-15).
- [X] T016 [Responsable] Publicar el paquete de la app y aplicar el host. Verificado por el responsable (2026-12-15).
- [X] T017 [Responsable] Encender E022, comparar el puntaje y el tiempo, y apagar. Verificado por el responsable (2026-12-15).

## Dependencias y ejecución

- T001 y T002 antes de US1. T003 → T004 → T005.
- US2 no depende del código de la app: T006 y T007 en paralelo; T008 después de T007.
- T009 necesita US2. T010 a T012 al final; T013 a T017 después de integrar.
- **MVP**: Phase 2 y US1 (E022 funcionando en la app, sin infraestructura). La demo necesita además US2 y US3.
