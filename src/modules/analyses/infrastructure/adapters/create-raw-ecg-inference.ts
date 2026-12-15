import "server-only";
import { createSageMakerRuntimeClient } from "@/infrastructure/aws/sagemaker/sagemaker-runtime-client";
import type { RawEcgInference } from "../../application/ports/out/raw-ecg-inference";
import { ModelInferenceError } from "../../domain/analysis-errors";
import { createHttpRawEcgInference } from "./http-raw-ecg-inference";
import { createHttpHviInference } from "./http-hvi-inference";
import { createHttpShdInference } from "./http-shd-inference";
import { createSageMakerE022Inference } from "./sagemaker-e022-inference";
import { createSageMakerHviInference } from "./sagemaker-hvi-inference";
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

// Cada modelo tiene dos formas excluyentes: el punto de inferencia (desplegado) o el servicio por HTTP. Con las dos
// configuradas no se elige ninguna.
function deployedOrHttp({ endpointName, httpEndpoint, deployed, http }: {
  endpointName: string | undefined;
  httpEndpoint: string | undefined;
  deployed: typeof createSageMakerShdInference;
  http: () => RawEcgInference | null;
}): RawEcgInference | null {
  if (!endpointName) return http();
  const region = process.env.AWS_REGION;
  if (!region || httpEndpoint) return null;
  return deployed({ client: createSageMakerRuntimeClient({ region }), endpointName });
}

/**
 * Cada modelo se habilita con su propia configuración y alcanza con uno. Los hashes son una declaración verificada
 * del operador, no descubrimiento ni healthcheck.
 */
export function createRawEcgInference(): RawEcgInference | null {
  const e022 = deployedOrHttp({
    endpointName: process.env.E022_SAGEMAKER_ENDPOINT_NAME, httpEndpoint: process.env.E022_INFERENCE_ENDPOINT,
    deployed: createSageMakerE022Inference,
    http: () => configured(createHttpRawEcgInference, process.env.E022_INFERENCE_ENDPOINT,
      process.env.E022_MODEL_SHA256, process.env.E022_PREPROCESSING_SHA256),
  });
  const shd = deployedOrHttp({
    endpointName: process.env.SHD_SAGEMAKER_ENDPOINT_NAME, httpEndpoint: process.env.SHD_INFERENCE_ENDPOINT,
    deployed: createSageMakerShdInference,
    http: () => configured(createHttpShdInference, process.env.SHD_INFERENCE_ENDPOINT,
      process.env.SHD_MODEL_SHA256, process.env.SHD_PREPROCESSING_SHA256),
  });
  const hvi = deployedOrHttp({
    endpointName: process.env.HVI_SAGEMAKER_ENDPOINT_NAME, httpEndpoint: process.env.HVI_INFERENCE_ENDPOINT,
    deployed: createSageMakerHviInference,
    http: () => configured(createHttpHviInference, process.env.HVI_INFERENCE_ENDPOINT,
      process.env.HVI_MODEL_SHA256, process.env.HVI_PREPROCESSING_SHA256),
  });
  if (!e022 && !shd && !hvi) return null;

  const capabilities = Object.freeze({
    echonext: Object.freeze({ status: "NOT_AVAILABLE", reason: "PDF_PREPROCESSING_NOT_VERIFIED" } as const),
    e022: e022?.getCapabilities().e022 ?? Object.freeze({ status: "NOT_AVAILABLE", reason: "E022_NOT_CONFIGURED" } as const),
    shd: shd?.getCapabilities().shd ?? Object.freeze({ status: "NOT_AVAILABLE", reason: "SHD_NOT_CONFIGURED" } as const),
    hvi: hvi?.getCapabilities().hvi ?? Object.freeze({ status: "NOT_AVAILABLE", reason: "HVI_NOT_CONFIGURED" } as const),
  });
  const models = { echonext: null, e022, shd, hvi };

  return {
    getCapabilities: () => capabilities,
    async predict(input) {
      const model = models[input.component];
      if (!model) throw new ModelInferenceError("MODEL_UNAVAILABLE");
      return model.predict(input);
    },
  };
}
