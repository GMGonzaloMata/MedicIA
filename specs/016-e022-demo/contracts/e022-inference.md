# Contrato: inferencia de E022

Es el mismo por HTTP local y por SageMaker. Puerto de la app: `RawEcgInference`.

## Pedido

`Content-Type: application/json`, hasta 2 MiB.

```text
{ "waveform_uv": número[12][5000],
  "observed":    booleano[12][5000],
  "tabular": { "age_at_ecg", "sex" (0|1), "ventricular_rate", "pr_interval", "qrs_duration", "qt_corrected" }  // número o null }
```

Ningún identificador, PDF ni dato del paciente fuera de esas seis variables.

## Respuestas

| Estado | Cuerpo | Resultado en la app |
|---|---|---|
| 200 | `{status:"scored", model:"e022-combined", target:"lvef_lte_45", score:0..1, research_only:true}` | `COMPLETED` |
| 422 | `{status:"unscored", reason}` con `reason` conocido | `FAILED`, `INPUT_REJECTED` |
| otro, o cuerpo que no cumple | — | `FAILED`, `INTERNAL` |

`reason`: `invalid_request_fields`, `invalid_tabular_fields`, `invalid_tabular_values`, `invalid_sex`, `invalid_samples_or_mask`, `invalid_shape`, `invalid_observed_signal`.

## Por SageMaker

- `InvokeEndpoint` sobre `medicia-dev-e022`, plazo de 30 s, sin reintentos propios del adaptador.
- El 422 llega como `ModelError` con `OriginalStatusCode` y `OriginalMessage`.
- Punto apagado o sin permiso: `MODEL_UNAVAILABLE`. Plazo vencido: `TIMEOUT`.
- Los registros llevan solo el nombre del error y el código.

## Configuración

| Variable | Dónde |
|---|---|
| `E022_SAGEMAKER_ENDPOINT_NAME` y `AWS_REGION` | demo |
| `E022_INFERENCE_ENDPOINT`, `E022_MODEL_SHA256`, `E022_PREPROCESSING_SHA256` | local |

Las dos formas son excluyentes.
