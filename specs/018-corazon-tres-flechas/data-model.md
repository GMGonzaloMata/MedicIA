# Modelo de datos: Corazón 3D con tres flechas

No hay cambios de base de datos ni de contratos de modelos. Solo un tipo de presentación:

## Indicador del corazón (solo interfaz, no se persiste)

| Campo | Descripción |
|---|---|
| `id` | Identificador único en la página (prefijo para ids de SVG y de accesibilidad). |
| `label` | Nombre de la variable, en español y en lenguaje de posible hallazgo. |
| `value` | Número entre 0 y 1 devuelto por el modelo, o `null` si no está disponible. |
| `valueText` | Se obtiene de `formatPercent(value)`; «No disponible» si `value` es `null`. |
| `note` | Aclaración visible junto a la flecha (obligatoria en E022 y HVI; la propia de SHD). |

Reglas: `value` nunca se sustituye por 0; el orden de la lista no depende de los valores; un indicador por modelo, sin combinar.

**Fuentes (ya existentes):** `.npz` → `AnalysisResult.probabilities` (`shd`, `lvef_lte_45`, `lvwt_gte_13`); PDF → `UnifiedReportPublication.contributions` (`shd.execution.result.score`, `e022…score`, `hvi…score`) y `components`/`capabilities` para el estado.
