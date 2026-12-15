import { z } from "zod";
import type { RawEcgCapabilities } from "../../application/ports/out/raw-ecg-inference";
import { ModelInferenceError } from "../../domain/analysis-errors";

// Contrato de respuesta de E022, igual por HTTP local y por SageMaker. El contenedor no devuelve huellas: las del
// paquete congelado son las que declara quien lo despliega.
export const E022_MODEL_SHA256 = "a453f8cbcb580f8ff0e591ba90e872931a658d60e0fedb6184d4a619e9583f96";
export const E022_PREPROCESSING_SHA256 = "243cdfaa1f71080d38898ee7afa5af153dd1550096f1a5c2a33363ed14e292d9";
const PREPROCESSING_REFERENCE = `sha256:${E022_PREPROCESSING_SHA256}`;

const scoredSchema = z.strictObject({ status: z.literal("scored"), model: z.literal("e022-combined"),
  target: z.literal("lvef_lte_45"), score: z.number().finite().min(0).max(1), research_only: z.literal(true) });
const unscoredSchema = z.strictObject({ status: z.literal("unscored"), reason: z.enum([
  "invalid_request_fields", "invalid_tabular_fields", "invalid_tabular_values", "invalid_sex", "invalid_samples_or_mask",
  "invalid_shape", "invalid_observed_signal",
]) });

export const E022_CAPABILITIES: RawEcgCapabilities = Object.freeze({
  echonext: Object.freeze({ status: "NOT_AVAILABLE", reason: "PDF_PREPROCESSING_NOT_VERIFIED" }),
  e022: Object.freeze({ status: "AVAILABLE", preprocessingReference: PREPROCESSING_REFERENCE }),
});

/** Un rechazo reconocido es un error de la entrada; cualquier otra cosa, un fallo interno. */
export function rejectedE022Input(value: unknown): ModelInferenceError {
  return new ModelInferenceError(unscoredSchema.safeParse(value).success ? "INPUT_REJECTED" : "INTERNAL");
}

export function toE022Execution(value: unknown): object {
  const parsed = scoredSchema.safeParse(value);
  if (!parsed.success) throw new ModelInferenceError("INTERNAL");
  return { component: "e022", modelName: parsed.data.model, modelVersion: `sha256:${E022_MODEL_SHA256}`,
    preprocessingReference: PREPROCESSING_REFERENCE, result: { target: parsed.data.target, score: parsed.data.score } };
}
