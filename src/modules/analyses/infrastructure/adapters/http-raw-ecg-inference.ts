import "server-only";
import { z } from "zod";
import type { RawEcgCapabilities, RawEcgInference } from "../../application/ports/out/raw-ecg-inference";
import { ModelInferenceError } from "../../domain/analysis-errors";
import { parseInferenceEndpoint, postRawEcg, rawEcgBody, type InferenceTransport } from "./raw-ecg-http";

const MODEL_SHA256 = "a453f8cbcb580f8ff0e591ba90e872931a658d60e0fedb6184d4a619e9583f96";
const PREPROCESSING_SHA256 = "243cdfaa1f71080d38898ee7afa5af153dd1550096f1a5c2a33363ed14e292d9";
const scoredSchema = z.strictObject({ status: z.literal("scored"), model: z.literal("e022-combined"),
  target: z.literal("lvef_lte_45"), score: z.number().finite().min(0).max(1), research_only: z.literal(true) });
const unscoredSchema = z.strictObject({ status: z.literal("unscored"), reason: z.enum([
  "invalid_request_fields", "invalid_tabular_fields", "invalid_tabular_values", "invalid_sex", "invalid_samples_or_mask",
  "invalid_shape", "invalid_observed_signal",
]) });
interface HttpRawEcgInferenceOptions {
  endpoint: string;
  modelSha256: string;
  preprocessingSha256: string;
  fetch?: InferenceTransport;
  allowLoopbackHttpForTests?: boolean;
}

/** E022 ya normaliza/imputa/escala en inference.py. Aquí solo se valida y mapea su wire. */
export function createHttpRawEcgInference(options: HttpRawEcgInferenceOptions): RawEcgInference {
  if (options.modelSha256 !== MODEL_SHA256 || options.preprocessingSha256 !== PREPROCESSING_SHA256) {
    throw new ModelInferenceError("MODEL_UNAVAILABLE");
  }
  const endpoint = parseInferenceEndpoint(options.endpoint, options.allowLoopbackHttpForTests === true);
  const transport = options.fetch ?? globalThis.fetch;
  const preprocessingReference = `sha256:${PREPROCESSING_SHA256}`;
  const capabilities: RawEcgCapabilities = Object.freeze({
    echonext: Object.freeze({ status: "NOT_AVAILABLE", reason: "PDF_PREPROCESSING_NOT_VERIFIED" }),
    e022: Object.freeze({ status: "AVAILABLE", preprocessingReference }),
  });
  return {
    getCapabilities: () => capabilities,
    async predict({ component, extraction, signal }) {
      if (component !== "e022") throw new ModelInferenceError("MODEL_UNAVAILABLE");
      if (signal.aborted) throw new ModelInferenceError("TIMEOUT");
      const { status, value } = await postRawEcg({ endpoint, body: rawEcgBody(extraction), transport, signal });
      if (status === 422) {
        throw new ModelInferenceError(unscoredSchema.safeParse(value).success ? "INPUT_REJECTED" : "INTERNAL");
      }
      const parsed = scoredSchema.safeParse(value);
      if (!parsed.success) throw new ModelInferenceError("INTERNAL");
      return { component: "e022", modelName: parsed.data.model, modelVersion: `sha256:${MODEL_SHA256}`, preprocessingReference,
        result: { target: parsed.data.target, score: parsed.data.score } };
    },
  };
}
