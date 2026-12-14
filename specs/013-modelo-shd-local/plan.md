# Implementation Plan: Modelo SHD de cardiopatía estructural (etapa local)

**Branch**: `013-modelo-shd-local` | **Date**: 2026-11-29 | **Spec**: [spec.md](spec.md)

## Summary

SHD se suma como tercer componente (`shd`) del informe integrado de estudios PDF. La aplicación le envía la extracción ya guardada a un servicio local externo, a través del puerto de inferencia existente. Sin cambios de base de datos ni de infraestructura. Antes de construir se comprueba que el PDF del instituto sirva ([research.md](research.md), R1).

## Technical Context

**Language/Version**: TypeScript `strict`, Next.js instalado en el proyecto. Servicio externo en Python 3.11.

**Primary Dependencies**: Next.js, React, Zod, Prisma. Sin dependencias nuevas en este repositorio. El servicio externo usa las de `requirements.txt` del paquete.

**Storage**: PostgreSQL, columna JSONB existente `analyses.integrated_result`.

**Testing**: Vitest (unitarias e integración) y Playwright.

**Target Platform**: entorno local de desarrollo en Windows.

**Project Type**: monolito modular web.

**Performance Goals**: resultado visible en menos de 1 minuto (SC-002); 30 s por componente, como hoy.

**Constraints**: paquete del modelo sin modificar; sin datos reales de pacientes; HTTP solo en loopback.

**Scale/Scope**: un desarrollador, un estudio por vez. Dos adaptadores, un dominio, un caso de uso, un repositorio y una vista.

## Constitution Check

| Principio | Cumplimiento |
|---|---|
| I. Apoyo clínico | Puntuación de investigación sin alerta ni umbral; una falla no genera resultado. |
| II. Aislamiento | No hay rutas ni consultas nuevas; se reutiliza la autorización. Se prueba el rechazo entre clínicas con `shd`. |
| III. Hexagonal | El dominio no conoce HTTP; el adaptador implementa `RawEcgInference`. |
| IV. Trazabilidad | Estado, momentos, versión y huellas por componente. |
| V. Extensibilidad | Se agrega un componente. El flujo pasa a recorrer los componentes en lugar de nombrar dos. |
| VI. Datos clínicos | Al servicio no viajan identificadores; nada se registra en logs; pruebas sin datos reales. |
| VII. Interfaz | Ver [contrato de presentación](contracts/report-presentation.md). |
| VIII. Código verificable | Respuestas validadas con Zod; cobertura de líneas de 80 % o más. |

**Restricciones**: la inferencia aprobada es SageMaker. Esta etapa usa un servicio local detrás del mismo puerto, solo en desarrollo, como ya se hace con E022; la constitución no cambia. El código PyTorch queda fuera del repositorio.

**Resultado**: pasa, antes y después del diseño. Sin violaciones.

## Project Structure

### Documentation (this feature)

```text
specs/013-modelo-shd-local/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── shd-inference.md
│   └── report-presentation.md
└── tasks.md            # lo crea speckit-tasks
```

### Source Code (repository root)

```text
src/modules/analyses/
├── domain/unified-report.ts                  # componente shd, cobertura
├── application/ports/out/                    # capacidades con shd
├── application/use-cases/request-integrated-analysis.ts   # tres componentes, reintentos CAS
├── infrastructure/adapters/
│   ├── create-raw-ecg-inference.ts           # combina los modelos configurados
│   ├── http-raw-ecg-inference.ts             # E022, usa lo compartido
│   ├── http-shd-inference.ts                 # nuevo
│   └── raw-ecg-http.ts                       # nuevo: cuerpo y transporte compartidos
└── infrastructure/repositories/prisma-analysis-repository.ts   # vencimiento incluye shd

src/app/(dashboard)/_studies/
├── _components/analysis/unified-report.tsx
├── _components/analysis/integrated-analysis-section.tsx
└── _lib/study-messages.ts

tests/
├── unit/modules/analyses/
├── unit/app/studies/
├── integration/analyses/
└── e2e/

Fuera del repositorio: medicia-ml/shd-local/   # servicio de inferencia SHD
```

**Structure Decision**: dentro del módulo `analyses` existente; `studies` no cambia salvo que la compuerta R1 falle.

## Orden de trabajo

1. Compuerta de compatibilidad del PDF (R1) y arranque local del extractor (R7).
2. Servicio SHD externo y su verificación contra `entrega_predecir.py`.
3. Dominio, caso de uso y repositorio.
4. Adaptador y composición.
5. Interfaz.
6. Recorrido completo y revisión.

## Riesgos

- **El PDF del instituto no se lee**: cambia el alcance y hay que replanificar esa parte (R1).
- **El extractor no se puede armar en este equipo**: sin él no hay recorrido de punta a punta (R7).
- **E022 no disponible localmente**: los informes de prueba serán parciales.

## Complexity Tracking

Sin violaciones que justificar.
