# Implementation Plan: Indicador de FEVI (E022) en la demo desplegada

**Branch**: `016-e022-demo` | **Date**: 2026-12-14 | **Spec**: [spec.md](spec.md)

## Summary

E022 ya está en el dominio, el informe y el adaptador HTTP local. Falta servirlo en la demo: un adaptador por SageMaker, su punto de inferencia apagado por defecto, los permisos mínimos y la guía. Se repite el esquema de SHD (015). No hay cambios en `medicia-ml`: la imagen verificada ya cumple el contrato de SageMaker ([research.md](research.md)).

## Technical Context

**Language/Version**: TypeScript estricto sobre Node.js 24; Terraform (HCL).

**Primary Dependencies**: las actuales (`@aws-sdk/client-sagemaker-runtime`, Zod). Ninguna nueva.

**Storage**: sin cambios.

**Testing**: Vitest y `terraform test`.

**Target Platform**: EC2 (app y extractor) y SageMaker `ml.t2.medium` en sa-east-1.

**Project Type**: monolito modular Next.js.

**Performance Goals**: informe en menos de 2 minutos con los servicios encendidos; plazo de 30 s por invocación.

**Constraints**: apagado por defecto; 0,089 USD/h encendido; sin registrar datos clínicos.

**Scale/Scope**: demo académica.

## Constitution Check

| Principio | Cumplimiento |
|---|---|
| I. Apoyo clínico | La presentación no cambia: posible hallazgo, sin umbral ni valor de FEVI. |
| II. Multi-tenant | Sin cambios de autorización; el adaptador no recibe identidad ni tenant. |
| III. Hexagonal | Solo un adaptador de infraestructura detrás del puerto existente. |
| IV. Trazabilidad | Modelo, versión y preprocesamiento fijados (límite en research R3). |
| V. Extensibilidad | El flujo general no cambia. |
| VI. Datos clínicos | Sin datos nuevos guardados; plazo de conservación sigue pendiente. |
| VII. Interfaz | Sin vistas nuevas; solo un texto fijo en el resultado de E022, con los tokens existentes. |
| VIII. Código | Sin `any`; respuestas validadas; pruebas del adaptador. |
| Restricciones | Inferencia en SageMaker, Terraform en `infra/`, modelo fuera del repositorio. |

Sin violaciones. Se revisó de nuevo después del diseño, con el mismo resultado.

## Project Structure

```text
src/modules/analyses/infrastructure/adapters/
├── sagemaker-raw-ecg.ts          # nuevo: invocación común (research R6)
├── sagemaker-e022-inference.ts   # nuevo
├── e022-contract.ts              # nuevo: huellas y respuesta, compartido con HTTP
├── sagemaker-shd-inference.ts    # usa la invocación común
├── http-raw-ecg-inference.ts     # usa e022-contract
└── create-raw-ecg-inference.ts   # elige el adaptador (research R5)
tests/unit/modules/analyses/infrastructure/
src/app/(dashboard)/_studies/_components/analysis/unified-report.tsx  # texto fijo de E022
infra/bootstrap/                  # límites de SageMaker y de la demo
infra/environments/dev/           # repositorio, catálogo, rol, host
infra/modules/demo-host/          # permiso y variable E022_SAGEMAKER_ENDPOINT_NAME
infra/DEPLOY-PDF-E022.md          # nuevo
memory/architecture.md, memory/project-structure.md, README.md
```

**Structure Decision**: la estructura actual; no se crean módulos ni puertos.

## Riesgos

- **Reemplazo de la EC2** al aplicar el host: unos minutos sin servicio y certificado nuevo.
- **Latencia** en `ml.t2.medium` sin medir; si supera 30 s, se revisa el tipo de instancia.
- **Costo**: SHD y E022 encendidos suman 0,178 USD/h; la alerta es de 20 USD.
- **E022 apagado** hace que cada informe salga parcial con E022 fallido (decisión de la especificación).

## Complexity Tracking

Sin violaciones que justificar.
