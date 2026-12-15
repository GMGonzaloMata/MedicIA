# Implementation Plan: Indicador de HVI (pared ≥ 13 mm) en la demo desplegada

**Branch**: `017-hvi-demo` | **Date**: 2026-12-15 | **Spec**: [spec.md](spec.md)

## Summary

A diferencia de E022 (016), HVI no está en el informe integrado: hay que sumarlo como cuarto componente opcional de `ecg-unified.v1` (patrón de SHD en 013, que mantiene legibles los informes viejos), con su adaptador, su configuración, su tarjeta en el informe y su punto de inferencia en SageMaker, apagado por defecto. El servicio ya existe y está verificado en `medicia-ml/hvi-local`: no se toca ([research.md](research.md)).

## Technical Context

**Language/Version**: TypeScript estricto sobre Node.js 24; Terraform (HCL).

**Primary Dependencies**: las actuales (`@aws-sdk/client-sagemaker-runtime`, Zod). Ninguna nueva.

**Storage**: sin cambios de esquema ni migraciones. El informe es un documento JSON versionado (`ecg-unified.v1`); el componente nuevo es opcional ([data-model.md](data-model.md)).

**Testing**: Vitest y `terraform test`.

**Target Platform**: EC2 (app y extractor) y SageMaker `ml.t2.medium` en sa-east-1.

**Project Type**: monolito modular Next.js.

**Performance Goals**: informe en menos de 2 minutos con los servicios encendidos; plazo de 30 s por invocación.

**Constraints**: apagado por defecto; 0,089 USD/h encendido; sin registrar datos clínicos.

**Scale/Scope**: demo académica.

## Constitution Check

| Principio | Cumplimiento |
|---|---|
| I. Apoyo clínico | «Posible hipertrofia (pared ≥ 13 mm)»; sin umbral, sin probabilidad, sin diagnóstico; advertencia de modelo exploratorio. |
| II. Multi-tenant | Sin cambios de autorización; el adaptador no recibe identidad ni tenant. |
| III. Hexagonal | Solo adaptadores de infraestructura detrás del puerto `RawEcgInference`; el dominio gana un componente. |
| IV. Trazabilidad | Modelo, versión y preprocesamiento fijados con huellas (R3); el límite de verificación se documenta. |
| V. Extensibilidad | Es la extensión prevista: un componente más, sin tocar los existentes. |
| VI. Datos clínicos | Sin datos nuevos guardados fuera del informe; plazo de conservación sigue pendiente. |
| VII. Interfaz | Una sección con los tokens y componentes existentes. |
| VIII. Código | Sin `any`; respuestas validadas con Zod; pruebas del dominio, del adaptador y de la vista. |
| Restricciones | Inferencia en SageMaker, Terraform en `infra/`, modelo fuera del repositorio. |

Sin violaciones. Se revisó de nuevo después del diseño, con el mismo resultado.

## Project Structure

```text
src/modules/analyses/domain/unified-report.ts                 # componente hvi opcional (R1)
src/modules/analyses/application/ports/out/raw-ecg-inference.ts  # capacidades: hvi opcional
src/modules/analyses/application/use-cases/request-integrated-analysis.ts  # esquema de capacidades
src/modules/analyses/infrastructure/adapters/
├── hvi-contract.ts            # nuevo: huellas, respuesta y rechazos (R3, R4)
├── sagemaker-hvi-inference.ts # nuevo
├── http-hvi-inference.ts      # nuevo: servicio local (FR-010)
└── create-raw-ecg-inference.ts  # suma HVI (R5)
src/app/(dashboard)/_studies/_components/analysis/unified-report.tsx  # sección de HVI (R6)
tests/unit/...                 # dominio, adaptadores, vista; integración del informe
infra/bootstrap/               # repositorio y punto hvi en los límites (R7)
infra/environments/dev/        # repositorio, catálogo, rol, host
infra/modules/demo-host/       # permiso y variable HVI_SAGEMAKER_ENDPOINT_NAME
infra/DEPLOY-PDF-HVI.md        # nuevo
memory/architecture.md, memory/project-structure.md, README.md, infra/README.md
```

**Structure Decision**: la estructura actual; no se crean módulos ni puertos.

## Riesgos

- **Reemplazo de la EC2** al aplicar el host: cambia su entorno, como en 015 y 016. Conviene aplicar HVI cuando E022 todavía no se haya desplegado, o en el mismo `apply`, para reemplazarla una sola vez (R8).
- **El modelo de HVI se crea en cada `apply` de dev** aunque esté apagado: necesita la imagen y el artefacto ya subidos, igual que E022. La guía lo ordena (R8).
- **Sexo ausente**: HVI queda sin resultado para esos PDFs (decisión de la especificación).
- **Latencia** en `ml.t2.medium` sin medir; si supera 30 s, se revisa el tipo de instancia.
- **Costo**: SHD, E022 y HVI encendidos suman 0,267 USD/h; la alerta es de 20 USD.
- **HVI apagado** hace que cada informe salga parcial con HVI fallido (como E022).

## Complexity Tracking

Sin violaciones que justificar.
