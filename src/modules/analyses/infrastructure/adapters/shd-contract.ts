import { z } from "zod";
import type { RawEcgCapabilities } from "../../application/ports/out/raw-ecg-inference";
import { ModelInferenceError } from "../../domain/analysis-errors";
import { SHD_FIELDS } from "../../domain/unified-report";

// Contrato de respuesta de SHD, igual por HTTP local y por SageMaker (specs/013-modelo-shd-local). Las huellas del
// paquete congelado (research.md, R6) se comparan en cada respuesta, para no registrar una versión que no se usó.
export const SHD_MODEL_SHA256 = "4438484a85ab405cabd24e084791a88a7154436b2bda016df62c8c007f0c737b";
export const SHD_PREPROCESSING_SHA256 = "f09ae6e7a16f25683d9ed754dc2caa38ead053ea3e264b2ceb2f06ed6d9c972e";
const SHD_PROTOCOL_SHA256 = "39c513c29962a47ef2b210b4379d9ba7130ee789348e0e806c12f66a74747d64";
const PREPROCESSING_REFERENCE = `sha256:${SHD_PREPROCESSING_SHA256}`;

const scoredSchema = z.strictObject({
  status: z.literal("scored"), model: z.literal("shd-fusion"), target: z.literal("shd_moderate_or_greater"),
  score: z.number().finite().min(0).max(1),
  missing_fields: z.array(z.enum(SHD_FIELDS)).refine((fields) => new Set(fields).size === fields.length),
  research_only: z.literal(true), model_sha256: z.literal(SHD_MODEL_SHA256),
  preprocessing_sha256: z.literal(SHD_PREPROCESSING_SHA256), protocol_sha256: z.literal(SHD_PROTOCOL_SHA256),
});
const unscoredSchema = z.strictObject({ status: z.literal("unscored"), reason: z.enum([
  "invalid_request_fields", "invalid_tabular_values", "invalid_shape", "invalid_samples_or_mask", "unsupported_layout",
]) });

export const SHD_CAPABILITIES: RawEcgCapabilities = Object.freeze({
  echonext: Object.freeze({ status: "NOT_AVAILABLE", reason: "PDF_PREPROCESSING_NOT_VERIFIED" }),
  e022: Object.freeze({ status: "NOT_AVAILABLE", reason: "E022_NOT_CONFIGURED" }),
  shd: Object.freeze({ status: "AVAILABLE", preprocessingReference: PREPROCESSING_REFERENCE }),
});

/** Un rechazo reconocido es un error de la entrada; cualquier otra cosa, un fallo interno. */
export function rejectedShdInput(value: unknown): ModelInferenceError {
  return new ModelInferenceError(unscoredSchema.safeParse(value).success ? "INPUT_REJECTED" : "INTERNAL");
}

export function toShdExecution(value: unknown): object {
  const parsed = scoredSchema.safeParse(value);
  if (!parsed.success) throw new ModelInferenceError("INTERNAL");
  return {
    component: "shd", modelName: parsed.data.model, modelVersion: `sha256:${SHD_MODEL_SHA256}`,
    preprocessingReference: PREPROCESSING_REFERENCE,
    result: { target: parsed.data.target, score: parsed.data.score, missingFields: parsed.data.missing_fields,
      protocolSha256: SHD_PROTOCOL_SHA256 },
  };
}
