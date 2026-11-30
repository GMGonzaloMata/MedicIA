# Guía de validación (local)

## Requisitos

- Aplicación y base de datos locales funcionando, con PDF de carga habilitada.
- Paquete `SHD-modelo-congelado-local` sin modificar.
- Python 3.11 y Docker.
- PDF con formato del instituto, sintético o anonimizado (sin nombre, ID, fecha ni institución, tampoco en el nombre del archivo), fuera del repositorio.

## 1. Compuerta de compatibilidad (research.md, R1)

Pasar el PDF por el extractor y por el adaptador del paquete. Esperado: 12 derivaciones a 500 Hz y máscara igual al esquema del adaptador. Registrar solo formas y aceptación o rechazo, nunca valores clínicos. Si falla, detenerse.

## 2. Servicios

1. Extractor en `127.0.0.1:18081` (research.md, R7). `GET /ping` responde `ready`.
2. Servicio SHD en `127.0.0.1:18082` ([contrato](contracts/shd-inference.md)). `GET /ping` responde `ready`.
3. Variables de entorno del proceso de la aplicación: `PDF_EXTRACTION_ENDPOINT`, las tres `SHD_*` y `PDF_E022_LOCAL_SYNTHETIC=1`.

E022 es opcional. Sin él, el informe queda parcial y lo declara no disponible.

## 3. Escenarios

| # | Acción | Esperado |
|---|---|---|
| 1 | Cargar el PDF y pedir el análisis | SHD completado, con puntaje y procedencia (SC-007) en menos de 1 minuto (SC-002) |
| 2 | Comparar con `entrega_predecir.py --adaptada` sobre la misma señal y mediciones | Diferencia menor a 0,0001 (SC-001) |
| 3 | PDF sin edad o sexo | Completa e informa los faltantes |
| 4 | Servicio SHD apagado | `shd` falla, sin puntaje (SC-004) |
| 5 | Alterar una copia de `preprocesamiento.json` | El servicio no arranca |
| 6 | Quitar las variables `SHD_*` | SHD figura como no disponible |
| 7 | Abrir un informe anterior al cambio | Se ve igual que antes |
| 8 | Abrir un estudio `ecg1` | No se ofrece SHD (SC-005) |
| 9 | Usuario de otra clínica sobre el estudio o informe | Rechazado |
| 10 | Enviar al servicio una medición fuera de rango (señal sintética) | Puntúa, y la variable figura en `missing_fields` |

## 4. Controles

```powershell
npm run check
npm run test:e2e
```

Revisar además el informe en móvil y escritorio, en claro y oscuro, y que ningún texto lo presente como diagnóstico (SC-006).

## Resultados del 2026-11-29

**Verificado** con un solo PDF del instituto anonimizado, servicios locales reales, ingreso simulado y `next dev`:

- Escenario 1: SHD completado en 4,6 s, informe parcial.
- Escenario 2: el puntaje mostrado coincide con el de `entrega_predecir.py` (diferencia menor a 0,0001).
- Escenario 9: otra clínica no accede.
- Informe sin desborde horizontal a 1280 y 390 px, en claro y oscuro; recargar lo conserva.

**Cubierto solo por pruebas automáticas**: escenarios 3, 4, 6, 7 y 10 (unitarias, integración o del servicio) y 5 (verificación de huellas del servicio).

**No verificado**: escenario 8 en la app; tableta en el recorrido real; otros PDF del instituto; no existe una prueba de punta a punta de SHD en el repositorio (resto de T013).
