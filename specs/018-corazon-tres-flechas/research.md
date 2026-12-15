# Research: Corazón 3D con tres flechas

## Decisiones

1. **Un componente, 1–3 indicadores.** *Decisión:* generalizar `StructuralHeartCard` para recibir una lista de indicadores. *Razón:* el informe integrado antiguo (con EchoNext-Mini y un solo compuesto) debe verse igual (FR-014 de compatibilidad, spec «Edge Cases»), y con un indicador el dibujo es el actual. *Alternativas:* un componente nuevo de tres flechas (duplica el corazón y deja dos tarjetas que mantener).
2. **Flechas del corazón a cada valor, en disposición fija de tres filas.** Cada flecha nace de una zona distinta del corazón y termina con punta en su tarjeta de valor; las tarjetas van apiladas a la derecha en pantallas anchas. *Razón:* la asociación flecha–valor es inequívoca aunque dos valores sean casi iguales. *Alternativas:* flechas radiales alrededor del corazón (se superponen en pantallas medias).
3. **Pantalla angosta: sin flechas visibles, lista bajo el corazón.** Las flechas son decorativas (`aria-hidden`); la asociación se garantiza con el texto «nombre: valor» en una lista. *Razón:* FR-009/FR-011; hoy la línea ya se oculta debajo de 33 rem.
4. **Información accesible como lista de texto.** Cada indicador es un elemento de lista con nombre, valor y aclaración; mantiene `role="meter"` con valor numérico para los que tienen valor. El «no disponible» se escribe, sin `meter`.
5. **Valores de E022 y HVI en porcentaje con `formatPercent`** más la aclaración visible junto a la flecha (decisión del responsable). Los scores actuales con 6 decimales se mantienen en el «Detalle del modelo» para no perder precisión.
6. **Los tres valores del `.npz`** son `shd`, `lvef_lte_45` y `lvwt_gte_13`, ya devueltos y guardados por EchoNext-Mini (`FINDING_KEYS`). Los otros nueve no se muestran ni se envían (enmienda de 008 FR-004).
7. **Sin color por valor.** Las tres flechas y tarjetas usan el mismo token primario; el orden fijo (cardiopatía estructural, FEVI, pared) no depende del valor.
8. **Animación.** Se reutilizan `animate-draw-line` y `animate-callout-in`, con un retardo escalonado por flecha vía estilo en línea; todas con `motion-reduce:animate-none`.

## Sin pendientes

No quedan puntos «NEEDS CLARIFICATION».
