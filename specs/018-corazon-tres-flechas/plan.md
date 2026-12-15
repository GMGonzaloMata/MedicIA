# Implementation Plan: Corazón 3D con tres flechas, una por variable

**Branch**: `018-corazon-tres-flechas` | **Date**: 2026-12-15 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/018-corazon-tres-flechas/spec.md`

## Summary

Hoy la tarjeta del resultado (`StructuralHeartCard`) dibuja el corazón animado con una sola línea hacia un único valor. Se generaliza para recibir de uno a tres **indicadores** (nombre, valor, aclaración opcional o estado «no disponible») y dibujar una flecha por cada uno, del corazón a su valor. Con un `.npz` la pantalla antigua pasa a mostrar tres: cardiopatía estructural, FEVI ≤45 % y pared ≥13 mm (las tres que ya devuelve EchoNext-Mini). El informe integrado de PDF muestra tres: SHD, E022 y HVI, con la aclaración de puntuación sin calibrar en E022 y HVI. Es un cambio solo de presentación: no cambian modelos, contratos, datos ni infraestructura.

## Technical Context

**Language/Version**: TypeScript estricto, Next.js (versión instalada con cambios incompatibles: leer `node_modules/next/dist/docs/` antes de escribir) y React, Tailwind con tokens semánticos.

**Primary Dependencies**: ninguna nueva; se reutilizan `AnalysisHeart`, las animaciones de `globals.css` y `formatPercent`.

**Storage**: N/A. Los doce valores de EchoNext-Mini ya se guardan; se leen tres.

**Testing**: Vitest + Testing Library en `tests/unit/app/studies/`; Playwright en `tests/e2e/study-analysis.spec.ts` (cuenta `meter` por pantalla).

**Target Platform**: navegador, claro/oscuro, móvil a escritorio (desde 360 px).

**Project Type**: aplicación web (Next.js, componentes de servidor en `src/app/(dashboard)/_studies/`).

**Performance Goals**: sin cambios; la animación existente se mantiene.

**Constraints**: sin umbrales ni colores por valor; sin combinar modelos; `motion-reduce` en cada animación; texto equivalente para cada valor.

**Scale/Scope**: 2 pantallas (resultado de `.npz` e informe integrado), 1 componente generalizado, ~4 archivos de interfaz y sus pruebas.

## Constitution Check

| Principio | Evaluación |
|---|---|
| I. Apoyo clínico | Cumple: E022/HVI con aclaración «puntuación de investigación sin calibrar ni validar clínicamente»; SHD conserva la suya; el modelo sin resultado se ve «No disponible», sin valor ni cero; sin diagnóstico. |
| II. Multi-tenant | Sin cambio: mismos casos de uso y autorización. Ahora llegan al navegador tres de los doce valores del propio análisis, ya autorizado. |
| III. Hexagonal | Cumple: solo componentes de presentación; el valor de cada flecha se toma del resultado ya validado, sin lógica de negocio nueva. |
| IV. Trazabilidad | Sin cambio: el detalle de modelo/versión/preparación sigue disponible. |
| V. Extensibilidad | N/A. |
| VI. Datos | N/A (no hay datos nuevos). |
| VII. Interfaz | Cumple: tokens existentes, claro/oscuro, responsivo, nombre y valor en texto (no solo color ni flecha), foco y contraste, movimiento reducido. |
| VIII. Código | Cumple: tipado estricto, sin `any`. |

**Enmienda de especificación previa (no de la constitución):** la especificación 008, FR-004 (enmienda del 2026-11-24), dice que la pantalla del `.npz` muestra solo el compuesto y que los otros once valores no se envían al navegador. Por decisión del responsable (2026-12-15) pasan a mostrarse tres (compuesto, FEVI y pared ≥13 mm); los otros nueve siguen sin mostrarse ni enviarse. Se anota la enmienda en `specs/008-analisis-estudio-ecg/spec.md` al implementar.

Sin violaciones; no se completa Complexity Tracking. Resultado tras el diseño: se mantiene.

## Project Structure

### Documentation (this feature)

```text
specs/018-corazon-tres-flechas/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/ui-contract.md
└── tasks.md   # lo crea speckit-tasks
```

### Source Code (repository root)

```text
src/app/(dashboard)/_studies/
├── _components/analysis/
│   ├── structural-heart-card.tsx   # se generaliza a 1–3 indicadores con una flecha cada uno
│   ├── analysis-heart.tsx          # sin cambios (corazón animado)
│   ├── analysis-result.tsx         # .npz: arma los 3 indicadores de EchoNext-Mini
│   └── unified-report.tsx          # PDF: una tarjeta con SHD, E022 y HVI
├── _lib/findings-labels.ts         # descripciones/aclaraciones de los indicadores
src/app/globals.css                 # solo si hace falta una animación escalonada de flechas
tests/unit/app/studies/             # structural-heart-card, analysis-result, unified-report*
tests/e2e/study-analysis.spec.ts    # cantidad de meters por pantalla
specs/008-analisis-estudio-ecg/spec.md  # nota de enmienda de FR-004
```

**Structure Decision**: se reutilizan los archivos existentes; no hay módulos ni capas nuevas. `AnalysisResult` y `UnifiedReport` arman la lista de indicadores y la tarjeta los dibuja.

## Complexity Tracking

Sin violaciones que justificar.
