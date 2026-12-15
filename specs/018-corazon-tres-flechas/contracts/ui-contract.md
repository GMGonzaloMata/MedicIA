# Contrato de interfaz: tarjeta del corazón con flechas

## Componente `StructuralHeartCard` (generalizado)

Entradas: `idPrefix`, `indicators: Indicator[]` (1 a 3, ver [data-model.md](../data-model.md)), `children` (texto explicativo de la tarjeta).

Salida visible:
- Corazón animado existente (decorativo, `aria-hidden`).
- Por cada indicador: una flecha decorativa (`aria-hidden`) del corazón a su tarjeta de valor y la tarjeta con nombre, valor y aclaración.
- Pantalla ancha: flechas visibles, tarjetas apiladas a la derecha. Pantalla angosta (<33 rem de contenedor): sin flechas; tarjetas en lista bajo el corazón.

Accesibilidad:
- Lista (`ul`/`li`) con «nombre: valor» como texto; con valor, `role="meter"` con `aria-label` «nombre: valor», `aria-valuenow` redondeado a 0,1; sin valor, el texto «No disponible» y sin `meter`.
- `motion-reduce:animate-none` en el corazón, las flechas y las tarjetas.

Invariantes: mismo estilo para todos los indicadores; sin color, tamaño ni etiqueta que dependa del valor; no se muestra ninguna puntuación combinada.

## Pantallas

- **Resultado de `.npz`** (`AnalysisResult`): 3 indicadores en este orden: cardiopatía estructural, FEVI ≤45 %, pared ≥13 mm. Si falta alguno de los tres en el análisis, el resultado indica que no está disponible (no inventa valor).
- **Informe integrado de PDF** (`UnifiedReport`): 3 indicadores: SHD, E022, HVI. E022 y HVI con aclaración de investigación sin calibrar. Modelo apagado/fallido/no disponible → «No disponible».
- **Informe integrado antiguo con EchoNext-Mini:** se sigue viendo como hoy (un indicador por tarjeta).
