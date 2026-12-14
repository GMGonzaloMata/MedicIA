import "server-only";
import type { RawEcgInference } from "../../application/ports/out/raw-ecg-inference";
import { ModelInferenceError } from "../../domain/analysis-errors";
import { parseInferenceEndpoint, postRawEcg, rawEcgBody, type InferenceTransport } from "./raw-ecg-http";
import { SHD_CAPABILITIES, SHD_MODEL_SHA256, SHD_PREPROCESSING_SHA256, rejectedShdInput, toShdExecution } from "./shd-contract";

interface HttpShdInferenceOptions {
  endpoint: string;
  modelSha256: string;
  preprocessingSha256: string;
  fetch?: InferenceTransport;
  allowLoopbackHttpForTests?: boolean;
}

/** El servicio adapta, completa faltantes y escala con el código del paquete. Aquí no se transforma nada. */
export function createHttpShdInference(options: HttpShdInferenceOptions): RawEcgInference {
  if (options.modelSha256 !== SHD_MODEL_SHA256 || options.preprocessingSha256 !== SHD_PREPROCESSING_SHA256) {
    throw new ModelInferenceError("MODEL_UNAVAILABLE");
  }
  const endpoint = parseInferenceEndpoint(options.endpoint, options.allowLoopbackHttpForTests === true);
  const transport = options.fetch ?? globalThis.fetch;
  return {
    getCapabilities: () => SHD_CAPABILITIES,
    async predict({ component, extraction, signal }) {
      if (component !== "shd") throw new ModelInferenceError("MODEL_UNAVAILABLE");
      if (signal.aborted) throw new ModelInferenceError("TIMEOUT");
      const { status, value } = await postRawEcg({ endpoint, body: rawEcgBody(extraction), transport, signal });
      if (status === 422) throw rejectedShdInput(value);
      return toShdExecution(value);
    },
  };
}
