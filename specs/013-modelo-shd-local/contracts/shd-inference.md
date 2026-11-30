# Contrato: servicio local de inferencia SHD

Lo consume el adaptador de `analyses`. Lo implementa el servicio externo (fuera de este repositorio).

## Arranque

Verifica la integridad del paquete (research.md, R6). Si falla, termina sin escuchar. Escucha solo en `127.0.0.1:18082`.

`GET /ping` → 200 `{"status":"ready","model":"shd-fusion"}`.

## `POST /invocations`

`Content-Type: application/json`, con `Content-Length`, hasta 2 MiB.

```json
{
  "waveform_uv": [[/* 5000 números */] /* 12 derivaciones */],
  "observed": [[/* 5000 booleanos */] /* 12 */],
  "tabular": {
    "age_at_ecg": null, "sex": null, "ventricular_rate": 68,
    "pr_interval": 156, "qrs_duration": 98, "qt_corrected": 414
  }
}
```

- Orden de derivaciones: I, II, III, aVR, aVL, aVF, V1–V6. 500 Hz, µV. Muestras no observadas en 0.
- `sex`: 0 femenino, 1 masculino, `null` faltante. Cualquier campo tabular puede ser `null`.
- No viaja ningún identificador de paciente, estudio o clínica, ni el PDF.

## Respuestas

200:

```json
{
  "status": "scored", "model": "shd-fusion", "target": "shd_moderate_or_greater",
  "score": 0.0, "missing_fields": [], "research_only": true,
  "model_sha256": "…", "preprocessing_sha256": "…", "protocol_sha256": "…"
}
```

- Las tres huellas son las de los archivos que el servicio cargó y verificó. El adaptador las compara con las fijadas en su código; si alguna difiere, rechaza la respuesta (`INTERNAL`) y no guarda puntaje.
- `missing_fields` incluye las variables ausentes y las descartadas por estar fuera de rango.

## Rangos de las mediciones

Antes de puntuar, un valor fuera de rango pasa a faltante: `age_at_ecg` mayor que 0 y hasta 120; `ventricular_rate` 15–300; `pr_interval` 50–500; `qrs_duration` 30–300; `qt_corrected` 150–800. Los límites están incluidos, salvo el 0 de la edad.

422: `{"status":"unscored","reason":"<código>"}`, con `reason` en `invalid_request_fields`, `invalid_tabular_values`, `invalid_shape`, `invalid_samples_or_mask`, `unsupported_layout`.

503: servicio no disponible. Sin detalles.

El servicio no registra cuerpos, medidas ni puntajes.

## Comportamiento del adaptador

| Situación | Código del componente |
|---|---|
| 422 válido | `INPUT_REJECTED` |
| 404, 503 o falla de conexión | `MODEL_UNAVAILABLE` |
| Más de 30 s o cancelación | `TIMEOUT` |
| Cualquier otra respuesta o esquema | `INTERNAL` |

Respuesta de hasta 4 KiB, esquema estricto, sin redirecciones, reintentos ni credenciales. HTTPS, salvo loopback en `development` o `test` con `PDF_E022_LOCAL_SYNTHETIC=1`.

## Configuración (solo servidor)

| Variable | Valor |
|---|---|
| `SHD_INFERENCE_ENDPOINT` | URL de `/invocations` |
| `SHD_MODEL_SHA256` | huella de `fusion.pt` |
| `SHD_PREPROCESSING_SHA256` | huella de `preprocesamiento.json` |

El adaptador solo se habilita si las tres están y las huellas coinciden con las fijadas en el código. La huella del protocolo se fija en el código.
