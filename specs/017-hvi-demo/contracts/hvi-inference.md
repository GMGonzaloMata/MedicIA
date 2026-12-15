# Contrato: inferencia de HVI

Es el mismo por HTTP local y por SageMaker. Puerto de la app: `RawEcgInference`, componente `hvi`.

## Pedido

Idéntico al de E022 (`rawEcgBody`), hasta 2 MiB:

```text
{ "waveform_uv": número[12][5000],
  "observed":    booleano[12][5000],
  "tabular": { "age_at_ecg", "sex" (0|1), "ventricular_rate", "pr_interval", "qrs_duration", "qt_corrected" } }  // número o null, salvo sex
```

Ningún identificador, PDF ni dato del paciente fuera de esas seis variables. `sex: null` se rechaza.

## Respuestas

| Estado | Cuerpo | Resultado en la app |
|---|---|---|
| 200 | `{status:"scored", model:"hvi-combined", target:"lvwt_gte_13_flag", score:0..1, research_only:true}` | `COMPLETED` |
| 422 | `{status:"unscored", reason}` con `reason` conocido | `FAILED`, `INPUT_REJECTED` |
| otro, o cuerpo que no cumple | — | `FAILED`, `INTERNAL` |

`reason`: `invalid_request_fields`, `invalid_tabular_fields`, `invalid_tabular_values`, `invalid_sex`, `missing_sex`, `invalid_samples_or_mask`, `invalid_shape`, `invalid_observed_signal`.

## Informe

`result = { target: "lvwt_gte_13_flag", score }`; `modelName: "hvi-combined"`; `modelVersion: "sha256:<huella de model.tar.gz>"`; `preprocessingReference: "sha256:<huella de contract.json>"`.

## Por SageMaker

- `InvokeEndpoint` sobre `medicia-dev-hvi`, plazo de 30 s, sin reintentos propios del adaptador.
- El 422 llega como `ModelError` con `OriginalStatusCode` y `OriginalMessage`.
- Punto apagado o sin permiso: `MODEL_UNAVAILABLE`. Plazo vencido: `TIMEOUT`.
- Los registros llevan solo el nombre del error y el código.

## Configuración

| Variable | Dónde |
|---|---|
| `HVI_SAGEMAKER_ENDPOINT_NAME` y `AWS_REGION` | demo |
| `HVI_INFERENCE_ENDPOINT`, `HVI_MODEL_SHA256`, `HVI_PREPROCESSING_SHA256` | local |

Las dos formas son excluyentes.
