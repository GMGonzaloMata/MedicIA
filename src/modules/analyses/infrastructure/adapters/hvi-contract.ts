import { z } from "zod";
import type { RawEcgCapabilities } from "../../application/ports/out/raw-ecg-inference";
import { ModelInferenceError } from "../../domain/analysis-errors";

// Contrato de respuesta de HVI (E-018 combinado, objetivo «pared ≥ 13 mm»), igual por HTTP local y por SageMaker.
// El contenedor no devuelve huellas: las del paquete congelado son las que declara quien lo despliega.
export const HVI_MODEL_SHA256 = "20b0b768522670d2cc41ded2e392189d28ea6234d022346e4ae862b627e8e53a";
export const HVI_PREPROCESSING_SHA256 = "4d8e3229cea05a618fa099f2c424c3b26f3e6089e66a46f090de2a05569043a7";
const PREPROCESSING_REFERENCE = `sha256:${HVI_PREPROCESSING_SHA256}`;

const scoredSchema = z.strictObject({ status: z.literal("scored"), model: z.literal("hvi-combined"),
  target: z.literal("lvwt_gte_13_flag"), score: z.number().finite().min(0).max(1), research_only: z.literal(true) });
// Los motivos de E022 más `missing_sex`: HVI no supone el sexo.
const unscoredSchema = z.strictObject({ status: z.literal("unscored"), reason: z.enum([
  "invalid_request_fields", "invalid_tabular_fields", "invalid_tabular_values", "invalid_sex", "invalid_samples_or_mask",
  "invalid_shape", "invalid_observed_signal", "missing_sex",
]) });

export const HVI_CAPABILITIES: RawEcgCapabilities = Object.freeze({
  echonext: Object.freeze({ status: "NOT_AVAILABLE", reason: "PDF_PREPROCESSING_NOT_VERIFIED" }),
  e022: Object.freeze({ status: "NOT_AVAILABLE", reason: "E022_NOT_CONFIGURED" }),
  hvi: Object.freeze({ status: "AVAILABLE", preprocessingReference: PREPROCESSING_REFERENCE }),
});

/** Un rechazo reconocido es un error de la entrada; cualquier otra cosa, un fallo interno. */
export function rejectedHviInput(value: unknown): ModelInferenceError {
  return new ModelInferenceError(unscoredSchema.safeParse(value).success ? "INPUT_REJECTED" : "INTERNAL");
}

export function toHviExecution(value: unknown): object {
  const parsed = scoredSchema.safeParse(value);
  if (!parsed.success) throw new ModelInferenceError("INTERNAL");
  return { component: "hvi", modelName: parsed.data.model, modelVersion: `sha256:${HVI_MODEL_SHA256}`,
    preprocessingReference: PREPROCESSING_REFERENCE, result: { target: parsed.data.target, score: parsed.data.score } };
}
