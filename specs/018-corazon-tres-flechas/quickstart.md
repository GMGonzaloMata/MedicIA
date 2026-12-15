# Quickstart: validar el corazón con tres flechas

## Pruebas automáticas
1. `npm run check` (tipos, lint, pruebas con cobertura y compilación).
2. `npm run test:e2e` (cuenta de `meter` por pantalla en `study-analysis.spec.ts`).

## Revisión visual (`next-dev-loop`)
1. Subir un `.npz` de muestra y analizarlo: se ven tres flechas con sus valores (cardiopatía estructural, FEVI ≤45 %, pared ≥13 mm); ninguna destaca sobre otra.
2. Abrir un informe integrado de PDF con los tres modelos propios: tres flechas; E022 y HVI con la aclaración de sin calibrar.
3. Informe con un modelo apagado: su flecha dice «No disponible» y los otros valores se ven.
4. Ancho de 360 px, tema oscuro y «reducir movimiento»: sin cortes, contraste legible, todo quieto.

## Prueba en la demo (después)
Encender los cuatro modelos (guías `infra/DEPLOY-PDF-*.md`), analizar un `.npz` y un PDF, y apagar al terminar.
