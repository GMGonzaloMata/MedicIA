import "server-only";
import { createSageMakerRuntimeClient } from "@/infrastructure/aws/sagemaker/sagemaker-runtime-client";
import type { RawEcgInference } from "../../application/ports/out/raw-ecg-inference";
import { ModelInferenceError } from "../../domain/analysis-errors";
import { createHttpRawEcgInference } from "./http-raw-ecg-inference";
import { createHttpShdInference } from "./http-shd-inference";
import { createSageMakerShdInference } from "./sagemaker-shd-inference";

type ModelFactory = typeof createHttpRawEcgInference;

function configured(factory: ModelFactory, endpoint?: string, modelSha256?: string, preprocessingSha256?: string): RawEcgInference | null {
  if (!endpoint || !modelSha256 || !preprocessingSha256) return null;
  const isLocalSynthetic = process.env.PDF_E022_LOCAL_SYNTHETIC === "1" &&
    ["development", "test"].includes(process.env.NODE_ENV ?? "");
  try {
    return factory({ endpoint, modelSha256, preprocessingSha256, allowLoopbackHttpForTests: isLocalSynthetic });
  } catch {
    return null;
  }
}

// SHD tiene dos formas excluyentes: el punto de inferencia (desplegado) o el servicio local. Con las dos configuradas
// no se elige ninguna.
function configuredShd(): RawEcgInference | null {
  const endpointName = process.env.SHD_SAGEMAKER_ENDPOINT_NAME;
  if (!endpointName) {
    return configured(createHttpShdInference, process.env.SHD_INFERENCE_ENDPOINT,
      process.env.SHD_MODEL_SHA256, process.env.SHD_PREPROCESSING_SHA256);
  }
  const region = process.env.AWS_REGION;
  if (!region || process.env.SHD_INFERENCE_ENDPOINT) return null;
  return createSageMakerShdInference({ client: createSageMakerRuntimeClient({ region }), endpointName });
}

/**
 * Cada modelo se habilita con su propia configuración y alcanza con uno. Los hashes son una declaración verificada
 * del operador, no descubrimiento ni healthcheck.
 */
export function createRawEcgInference(): RawEcgInference | null {
  const e022 = configured(createHttpRawEcgInference, process.env.E022_INFERENCE_ENDPOINT,
    process.env.E022_MODEL_SHA256, process.env.E022_PREPROCESSING_SHA256);
  const shd = configuredShd();
  if (!e022 && !shd) return null;

  const capabilities = Object.freeze({
    echonext: Object.freeze({ status: "NOT_AVAILABLE", reason: "PDF_PREPROCESSING_NOT_VERIFIED" } as const),
    e022: e022?.getCapabilities().e022 ?? Object.freeze({ status: "NOT_AVAILABLE", reason: "E022_NOT_CONFIGURED" } as const),
    shd: shd?.getCapabilities().shd ?? Object.freeze({ status: "NOT_AVAILABLE", reason: "SHD_NOT_CONFIGURED" } as const),
  });
  const models = { echonext: null, e022, shd };

  return {
    getCapabilities: () => capabilities,
    async predict(input) {
      const model = models[input.component];
      if (!model) throw new ModelInferenceError("MODEL_UNAVAILABLE");
      return model.predict(input);
    },
  };
}
