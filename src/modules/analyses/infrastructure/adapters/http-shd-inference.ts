import "server-only";
import { z } from "zod";
import type { RawEcgCapabilities, RawEcgInference } from "../../application/ports/out/raw-ecg-inference";
import { ModelInferenceError } from "../../domain/analysis-errors";
import { SHD_FIELDS } from "../../domain/unified-report";
import { parseInferenceEndpoint, postRawEcg, rawEcgBody, type InferenceTransport } from "./raw-ecg-http";

// Huellas del paquete congelado (specs/013-modelo-shd-local/research.md, R6). El servicio informa las que cargó
// y se comparan en cada respuesta, para no registrar una versión que no se usó.
const MODEL_SHA256 = "4438484a85ab405cabd24e084791a88a7154436b2bda016df62c8c007f0c737b";
const PREPROCESSING_SHA256 = "f09ae6e7a16f25683d9ed754dc2caa38ead053ea3e264b2ceb2f06ed6d9c972e";
const PROTOCOL_SHA256 = "39c513c29962a47ef2b210b4379d9ba7130ee789348e0e806c12f66a74747d64";

const scoredSchema = z.strictObject({
  status: z.literal("scored"), model: z.literal("shd-fusion"), target: z.literal("shd_moderate_or_greater"),
  score: z.number().finite().min(0).max(1),
  missing_fields: z.array(z.enum(SHD_FIELDS)).refine((fields) => new Set(fields).size === fields.length),
  research_only: z.literal(true), model_sha256: z.literal(MODEL_SHA256),
  preprocessing_sha256: z.literal(PREPROCESSING_SHA256), protocol_sha256: z.literal(PROTOCOL_SHA256),
});
const unscoredSchema = z.strictObject({ status: z.literal("unscored"), reason: z.enum([
  "invalid_request_fields", "invalid_tabular_values", "invalid_shape", "invalid_samples_or_mask", "unsupported_layout",
]) });

interface HttpShdInferenceOptions {
  endpoint: string;
  modelSha256: string;
  preprocessingSha256: string;
  fetch?: InferenceTransport;
  allowLoopbackHttpForTests?: boolean;
}

/** El servicio adapta, completa faltantes y escala con el código del paquete. Aquí no se transforma nada. */
export function createHttpShdInference(options: HttpShdInferenceOptions): RawEcgInference {
  if (options.modelSha256 !== MODEL_SHA256 || options.preprocessingSha256 !== PREPROCESSING_SHA256) {
    throw new ModelInferenceError("MODEL_UNAVAILABLE");
  }
  const endpoint = parseInferenceEndpoint(options.endpoint, options.allowLoopbackHttpForTests === true);
  const transport = options.fetch ?? globalThis.fetch;
  const preprocessingReference = `sha256:${PREPROCESSING_SHA256}`;
  const capabilities: RawEcgCapabilities = Object.freeze({
    echonext: Object.freeze({ status: "NOT_AVAILABLE", reason: "PDF_PREPROCESSING_NOT_VERIFIED" }),
    e022: Object.freeze({ status: "NOT_AVAILABLE", reason: "E022_NOT_CONFIGURED" }),
    shd: Object.freeze({ status: "AVAILABLE", preprocessingReference }),
  });
  return {
    getCapabilities: () => capabilities,
    async predict({ component, extraction, signal }) {
      if (component !== "shd") throw new ModelInferenceError("MODEL_UNAVAILABLE");
      if (signal.aborted) throw new ModelInferenceError("TIMEOUT");
      const { status, value } = await postRawEcg({ endpoint, body: rawEcgBody(extraction), transport, signal });
      if (status === 422) {
        throw new ModelInferenceError(unscoredSchema.safeParse(value).success ? "INPUT_REJECTED" : "INTERNAL");
      }
      const parsed = scoredSchema.safeParse(value);
      if (!parsed.success) throw new ModelInferenceError("INTERNAL");
      return { component: "shd", modelName: parsed.data.model, modelVersion: `sha256:${MODEL_SHA256}`, preprocessingReference,
        result: { target: parsed.data.target, score: parsed.data.score, missingFields: parsed.data.missing_fields,
          protocolSha256: PROTOCOL_SHA256 } };
    },
  };
}
