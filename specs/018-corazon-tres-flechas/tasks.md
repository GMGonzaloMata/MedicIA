---

description: "Tareas de la especificación 018: corazón 3D con tres flechas"
---

# Tasks: Corazón 3D con tres flechas, una por variable

**Input**: documentos de `/specs/018-corazon-tres-flechas/`

**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md), [contracts/ui-contract.md](contracts/ui-contract.md)

**Tests**: se incluyen porque cambian pruebas existentes (cantidad de medidores, secciones del informe) y el cambio lleva lógica de armado de indicadores.

## Format: `[ID] [P?] [Story] Descripción con ruta`

- **[P]**: se puede hacer en paralelo (archivos distintos, sin dependencias)
- **[Story]**: historia de la especificación (US1, US2, US3)

## Phase 1: Setup

- [x] T001 Leer la guía de Next.js correspondiente en `node_modules/next/dist/docs/` y los apartados de `memory/design.md` sobre tokens, claro/oscuro y movimiento antes de tocar los componentes de `src/app/(dashboard)/_studies/_components/analysis/`.

## Phase 2: Foundational (bloquea US1, US2 y US3)

**Propósito**: la tarjeta del corazón admite de 1 a 3 indicadores con una flecha cada uno.

- [x] T002 Definir en `src/app/(dashboard)/_studies/_components/analysis/structural-heart-card.tsx` el tipo `HeartIndicator` (`id`, `label`, `value: number | null`, `note?`) según [data-model.md](data-model.md), y cambiar la tarjeta para recibir `indicators: HeartIndicator[]` (1 a 3) en lugar de `label`/`meterLabel`/`value`.
- [x] T003 En el mismo archivo, dibujar una flecha SVG decorativa (`aria-hidden`) del corazón a cada tarjeta de valor, con punta en el extremo del valor, nacida de zonas distintas del corazón, con `animate-draw-line` y `animate-callout-in` escalonados por flecha (retardo en línea) y `motion-reduce:animate-none`; con un solo indicador el dibujo debe quedar igual al actual.
- [x] T004 En el mismo archivo, renderizar los indicadores como lista `ul`/`li` con «nombre: valor» en texto; con valor, `role="meter"` (`aria-label` «nombre: valor», `aria-valuenow` redondeado a 0,1); sin valor, el texto «No disponible» y sin `meter`; la aclaración `note` visible junto a la flecha. Mismo estilo para todos (sin color ni tamaño por valor) y, bajo 33 rem de contenedor, sin flechas visibles y lista bajo el corazón.
- [x] T005 [P] Pruebas de la tarjeta en `tests/unit/app/studies/structural-heart-card.test.tsx`: 1, 2 y 3 indicadores; flechas con `aria-hidden`; «No disponible» sin `meter` ni valor 0; nota visible; mismo estilo en todos (sin clases de color por valor); texto «nombre: valor» presente; `motion-reduce` en las animaciones.

**Checkpoint**: la tarjeta se prueba sola con indicadores de ejemplo.

## Phase 3: User Story 1 — tres variables con un `.npz` (P1) 🎯 MVP

**Goal**: la pantalla del `.npz` muestra cardiopatía estructural, FEVI ≤45 % y pared ≥13 mm.

**Independent Test**: analizar un `.npz` de muestra y ver tres flechas con los valores del modelo.

- [x] T006 [P] [US1] En `src/app/(dashboard)/_studies/_lib/findings-labels.ts`, ajustar la explicación de la pantalla del `.npz` (hoy `COMPOSITE_DESCRIPTION` describe solo el compuesto) para que siga valiendo con las tres variables, sin lenguaje de diagnóstico.
- [x] T007 [US1] En `src/app/(dashboard)/_studies/_components/analysis/analysis-result.tsx`, tomar de `result.probabilities` solo `shd`, `lvef_lte_45` y `lvwt_gte_13`, en ese orden, con `findingLabel`; los otros nueve no se leen ni llegan al navegador; si falta una de las tres, ese indicador queda `value: null`; actualizar el comentario de cabecera.
- [x] T008 [US1] Actualizar `tests/unit/app/studies/analysis-result.test.tsx`: tres medidores con sus valores (`61,7 %`, `23,4 %` y el de pared), orden fijo, nueve hallazgos restantes ausentes del HTML, indicador faltante «No disponible», advertencia permanente y sin umbrales ni lenguaje de diagnóstico.
- [x] T009 [US1] Actualizar `tests/e2e/study-analysis.spec.ts`: `meters(page)` pasa de 1 a 3 en las pantallas del `.npz` (líneas con `toHaveCount(1)` de resultado) y comprobar que cada medidor es visible; revisar los usos que dependen de ese conteo.

**Checkpoint**: el `.npz` funciona de punta a punta con tres flechas.

## Phase 4: User Story 2 — SHD, E022 y HVI con un PDF (P2)

**Goal**: el informe integrado muestra una tarjeta con tres flechas, una por modelo propio.

**Independent Test**: informe con los tres modelos, con uno faltante y con ninguno propio.

- [x] T010 [US2] En `src/app/(dashboard)/_studies/_components/analysis/unified-report.tsx`, cuando haya contribución o capacidad de SHD, E022 o HVI, armar una sola tarjeta con los indicadores SHD, E022 y HVI (orden fijo): valor `score` en porcentaje; E022 y HVI con la aclaración «puntuación de investigación, sin calibrar ni validar clínicamente, no es una probabilidad ni un diagnóstico»; SHD conserva `shdWarning`; modelo sin contribución → `value: null`.
- [x] T011 [US2] En el mismo archivo, quitar de las secciones «Función ventricular» y «Grosor de la pared ventricular» los indicadores de E022 y HVI (su valor pasa a la tarjeta) y conservar para cada modelo el desplegable «Detalles del modelo» (nombre, versión, preparación, fecha) y los datos no utilizados de SHD; mantener sin cambios el EchoNext-Mini de informes antiguos.
- [x] T012 [US2] Indicar en la tarjeta que son indicadores independientes de modelos distintos que no se combinan (texto visible), y mantener el aviso profesional.
- [x] T013 [US2] Actualizar `tests/unit/app/studies/unified-report.test.tsx`, `unified-report-shd.test.tsx` y `unified-report-hvi.test.tsx`: tres flechas con SHD, E022 y HVI; aclaración visible en E022 y HVI y la de SHD; modelo fallido/no disponible sin valor ni cero; informe antiguo con EchoNext-Mini sin cambios; detalle de modelo disponible.

**Checkpoint**: el informe de PDF muestra las tres flechas y los informes antiguos se ven como antes.

## Phase 5: User Story 3 — pantalla, lector y movimiento (P3)

**Goal**: se lee completo en cualquier ancho, tema y preferencia de movimiento.

**Independent Test**: revisión en el navegador de ambos resultados.

- [x] T014 [US3] Ajustar en `src/app/(dashboard)/_studies/_components/analysis/structural-heart-card.tsx` (y `src/app/globals.css` solo si hace falta) los márgenes de flechas y tarjetas para que, desde 360 px y en tema claro y oscuro, nada se corte ni se superponga y el contraste sea legible; si es necesario, definir en `globals.css` un retardo escalonado sin valores fijos de color.
- [ ] T015 (pendiente: requiere navegador y datos reales) [US3] Verificar con la skill `next-dev-loop` y la guía de `tests/ui-verification.md` ambos resultados a 360 px y escritorio, claro/oscuro y «reducir movimiento», y registrar el resultado en `tests/ui-verification.md`.

## Phase 6: Polish

- [x] T016 [P] Anotar en `specs/008-analisis-estudio-ecg/spec.md` (FR-004) la enmienda del 2026-12-15: la pantalla del `.npz` muestra tres de los doce valores (compuesto, FEVI y pared ≥13 mm); los otros nueve siguen sin mostrarse ni enviarse.
- [x] T017 [P] Revisar `memory/design.md` y `memory/platform-context.md`; actualizar lo que describa la pantalla del resultado con un solo valor.
- [ ] T018 (parcial: tipos, lint, 2150 pruebas unitarias y compilación en verde; falta la corrida con base de pruebas y E2E) Ejecutar `npm run check` y `npm run test:e2e`; corregir lo que falle; informar lo que no se haya podido verificar.
- [x] T019 Ejecutar la skill `review-changes` (corre sola tras `speckit-implement`) y corregir los hallazgos bloqueantes.

## Dependencies & Execution Order

- Phase 1 → Phase 2 (bloquea todo) → Phase 3 (US1) y Phase 4 (US2) pueden ir en paralelo tras la Phase 2, porque tocan archivos distintos → Phase 5 (US3) tras US1 y US2 → Phase 6.
- Dentro de la Phase 2: T002 → T003 → T004 (mismo archivo); T005 después de T004.
- US1: T006 [P] con T007; T008 y T009 después de T007.
- US2: T010 → T011 → T012 (mismo archivo); T013 después.

## Parallel Example

Tras la Phase 2: una persona hace T006–T009 (US1) y otra T010–T013 (US2).

## Implementation Strategy

**MVP**: Phases 1–3 (la pantalla del `.npz` con tres flechas), que es lo primero que se prueba en la demo. Luego US2 (PDF), US3 (verificación visual) y el cierre. No hay cambios de datos, contratos ni infraestructura: no hay comandos reservados que ejecutar.
