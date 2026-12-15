# Data Model: HVI en la demo

Sin cambios de base de datos ni migraciones. El informe integrado es un documento JSON (`schemaVersion: "ecg-unified.v1"`) y gana un componente opcional.

## Capacidades

`capabilities.hvi` (opcional): `AVAILABLE` o `NOT_AVAILABLE` con motivo, como `shd`. Los informes anteriores no la tienen y se siguen leyendo.

## Componente `components.hvi` (opcional)

Mismos estados que los demás: `PENDING`, `PROCESSING`, `FAILED`, `COMPLETED` (con `modelName`, `modelVersion`, `preprocessingReference`, fechas y `failureCode`).

| Campo de `result` | Regla |
|---|---|
| `target` | literal `lvwt_gte_13_flag` |
| `score` | número finito entre 0 y 1; sin calibrar, sin umbral |

## Reglas

- Presente si y solo si su capacidad está `AVAILABLE` (misma validación de cobertura que los otros).
- Nunca se deriva ni se combina con otro componente.
- Un informe sin `hvi` se publica igual que antes.
