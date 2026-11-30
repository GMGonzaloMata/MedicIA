# Modelo de datos

Sin cambios en `prisma/schema.prisma` ni migraciones. Todo va en el documento `analyses.integrated_result` (`ecg-unified.v1`), validado por `src/modules/analyses/domain/unified-report.ts`.

## Capacidades

`capabilities.shd` (opcional al leer, obligatoria en pedidos nuevos):

- `{ "status": "AVAILABLE" }`, o
- `{ "status": "NOT_AVAILABLE", "reason": string }`. Motivo sin configuración: `SHD_NOT_CONFIGURED`.

## Componente `shd`

`components.shd` existe si y solo si `capabilities.shd` está `AVAILABLE`. Usa los mismos campos de ejecución que `e022`:

| Campo | Valor al completar |
|---|---|
| `analysisId` | el del pedido |
| `status` | `PENDING`, `PROCESSING`, `COMPLETED` o `FAILED` |
| `startedAt`, `finishedAt` | momentos de ejecución |
| `modelName` | `shd-fusion` |
| `modelVersion` | `sha256:<fusion.pt>` |
| `preprocessingReference` | `sha256:<preprocesamiento.json>` |
| `failureCode` | `null`; en `FAILED`, uno de los códigos actuales |
| `result` | ver abajo; `null` si no está `COMPLETED` |

### `result`

```json
{
  "target": "shd_moderate_or_greater",
  "score": 0.0,
  "missingFields": ["age_at_ecg", "sex"],
  "protocolSha256": "…64 hex…"
}
```

- `score`: número finito entre 0 y 1.
- `missingFields`: subconjunto sin repetidos de `age_at_ecg`, `sex`, `ventricular_rate`, `pr_interval`, `qrs_duration`, `qt_corrected`. Puede estar vacío. Incluye las variables ausentes y las descartadas por estar fuera de rango.
- `modelVersion`, `preprocessingReference` y `protocolSha256` salen de las huellas que informa el servicio, ya comparadas con las fijadas en el adaptador.
- No se guarda el umbral experimental ni ninguna alerta.

## Reglas

- Las claves `echonext` y `e022` no cambian. La clave `shd` del componente es distinta del hallazgo `shd` dentro del resultado de EchoNext.
- `coverage`: `WAITING` si algún componente sigue en curso; `NONE` si ninguno completó; `COMPLETE` si completaron todos los declarados en `capabilities`; si no, `PARTIAL`.
- Estados: `PENDING → PROCESSING → COMPLETED | FAILED`, igual que los demás componentes, con los mismos vencimientos.
- Un documento sin `shd` (anterior a este cambio) sigue siendo válido.
