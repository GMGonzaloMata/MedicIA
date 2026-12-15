import "server-only";
import type { RawEcgInference } from "../../application/ports/out/raw-ecg-inference";
import { ModelInferenceError } from "../../domain/analysis-errors";
import { E022_CAPABILITIES, E022_MODEL_SHA256, E022_PREPROCESSING_SHA256, rejectedE022Input, toE022Execution } from "./e022-contract";
import { parseInferenceEndpoint, postRawEcg, rawEcgBody, type InferenceTransport } from "./raw-ecg-http";

interface HttpRawEcgInferenceOptions {
  endpoint: string;
  modelSha256: string;
  preprocessingSha256: string;
  fetch?: InferenceTransport;
  allowLoopbackHttpForTests?: boolean;
}

/** E022 ya normaliza/imputa/escala en inference.py. Aquí solo se valida y mapea su wire. */
export function createHttpRawEcgInference(options: HttpRawEcgInferenceOptions): RawEcgInference {
  if (options.modelSha256 !== E022_MODEL_SHA256 || options.preprocessingSha256 !== E022_PREPROCESSING_SHA256) {
    throw new ModelInferenceError("MODEL_UNAVAILABLE");
  }
  const endpoint = parseInferenceEndpoint(options.endpoint, options.allowLoopbackHttpForTests === true);
  const transport = options.fetch ?? globalThis.fetch;
  return {
    getCapabilities: () => E022_CAPABILITIES,
    async predict({ component, extraction, signal }) {
      if (component !== "e022") throw new ModelInferenceError("MODEL_UNAVAILABLE");
      if (signal.aborted) throw new ModelInferenceError("TIMEOUT");
      const { status, value } = await postRawEcg({ endpoint, body: rawEcgBody(extraction), transport, signal });
      if (status === 422) throw rejectedE022Input(value);
      return toE022Execution(value);
    },
  };
}
