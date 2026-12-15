import "server-only";
import type { RawEcgInference } from "../../application/ports/out/raw-ecg-inference";
import { ModelInferenceError } from "../../domain/analysis-errors";
import { parseInferenceEndpoint, postRawEcg, rawEcgBody, type InferenceTransport } from "./raw-ecg-http";
import { HVI_CAPABILITIES, HVI_MODEL_SHA256, HVI_PREPROCESSING_SHA256, rejectedHviInput, toHviExecution } from "./hvi-contract";

interface HttpHviInferenceOptions {
  endpoint: string;
  modelSha256: string;
  preprocessingSha256: string;
  fetch?: InferenceTransport;
  allowLoopbackHttpForTests?: boolean;
}

/** El servicio prepara y puntúa con el código del paquete. Aquí no se transforma nada. */
export function createHttpHviInference(options: HttpHviInferenceOptions): RawEcgInference {
  if (options.modelSha256 !== HVI_MODEL_SHA256 || options.preprocessingSha256 !== HVI_PREPROCESSING_SHA256) {
    throw new ModelInferenceError("MODEL_UNAVAILABLE");
  }
  const endpoint = parseInferenceEndpoint(options.endpoint, options.allowLoopbackHttpForTests === true);
  const transport = options.fetch ?? globalThis.fetch;
  return {
    getCapabilities: () => HVI_CAPABILITIES,
    async predict({ component, extraction, signal }) {
      if (component !== "hvi") throw new ModelInferenceError("MODEL_UNAVAILABLE");
      if (signal.aborted) throw new ModelInferenceError("TIMEOUT");
      const { status, value } = await postRawEcg({ endpoint, body: rawEcgBody(extraction), transport, signal });
      if (status === 422) throw rejectedHviInput(value);
      return toHviExecution(value);
    },
  };
}
