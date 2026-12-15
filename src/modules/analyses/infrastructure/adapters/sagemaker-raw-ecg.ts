import "server-only";
import { InvokeEndpointCommand, type SageMakerRuntimeClient } from "@aws-sdk/client-sagemaker-runtime";

import type { RawEcgCapabilities, RawEcgInference } from "../../application/ports/out/raw-ecg-inference";
import type { IntegratedAnalysisComponent } from "../../application/ports/out/analysis-repository";
import { ModelInferenceError, type ModelInferenceErrorCode } from "../../domain/analysis-errors";
import { rawEcgBody } from "./raw-ecg-http";

// Parte común de los adaptadores de E022, SHD y HVI en SageMaker: invocación con plazo y traducción de errores.

const DEADLINE_MS = 30_000;
const MAX_RESPONSE_CHARS = 4096;
// Un punto apagado o inexistente responde `ValidationError`; sin permiso tampoco hay modelo para este usuario.
const UNAVAILABLE_NAMES = new Set(["ValidationError", "ServiceUnavailable", "AccessDeniedException"]);
const UNAVAILABLE_CODES = new Set(["ECONNREFUSED", "ENOTFOUND"]);

interface SageMakerErrorLike {
  name?: unknown;
  code?: unknown;
  // El SDK nombra así el estado y el cuerpo que devolvió el contenedor.
  ["OriginalStatusCode"]?: unknown;
  ["OriginalMessage"]?: unknown;
}

export interface SageMakerRawEcgContract {
  component: IntegratedAnalysisComponent;
  /** Nombre del modelo en el registro de errores. */
  label: string;
  capabilities: RawEcgCapabilities;
  rejectedInput(value: unknown): ModelInferenceError;
  toExecution(value: unknown): object;
}

export interface SageMakerRawEcgOptions {
  client: Pick<SageMakerRuntimeClient, "send">;
  endpointName: string;
}

function parseOrUndefined(text: unknown): unknown {
  if (typeof text !== "string" || text.length > MAX_RESPONSE_CHARS) return undefined;
  try { return JSON.parse(text); } catch { return undefined; }
}

function toInferenceError(error: unknown, aborted: boolean, contract: SageMakerRawEcgContract): ModelInferenceError {
  if (aborted) return new ModelInferenceError("TIMEOUT");
  if (error instanceof ModelInferenceError) return error;
  const candidate: SageMakerErrorLike = typeof error === "object" && error !== null ? error : {};
  const name = typeof candidate.name === "string" ? candidate.name : "";
  const code = typeof candidate.code === "string" ? candidate.code : "";
  const status = candidate["OriginalStatusCode"];
  // El contenedor respondió con error: SageMaker conserva su estado y su cuerpo.
  if (name === "ModelError" && status === 422) return contract.rejectedInput(parseOrUndefined(candidate["OriginalMessage"]));
  let result: ModelInferenceErrorCode = "INTERNAL";
  if (name === "AbortError" || name === "TimeoutError") result = "TIMEOUT";
  else if (UNAVAILABLE_NAMES.has(name) || UNAVAILABLE_CODES.has(code) || status === 503) result = "MODEL_UNAVAILABLE";
  return new ModelInferenceError(result);
}

/** Viajan señal, máscara y seis variables: ningún identificador. */
export function createSageMakerRawEcgInference(contract: SageMakerRawEcgContract,
  { client, endpointName }: SageMakerRawEcgOptions): RawEcgInference {
  return {
    getCapabilities: () => contract.capabilities,
    async predict({ component, extraction, signal }) {
      if (component !== contract.component) throw new ModelInferenceError("MODEL_UNAVAILABLE");
      if (signal.aborted) throw new ModelInferenceError("TIMEOUT");
      const body = rawEcgBody(extraction);
      const deadline = AbortSignal.any([signal, AbortSignal.timeout(DEADLINE_MS)]);
      try {
        const response = await client.send(
          new InvokeEndpointCommand({ EndpointName: endpointName, ContentType: "application/json", Accept: "application/json", Body: body }),
          { abortSignal: deadline },
        );
        const text = response.Body ? await response.Body.transformToString() : "";
        return contract.toExecution(parseOrUndefined(text));
      } catch (error) {
        const failure = toInferenceError(error, deadline.aborted, contract);
        // Solo el nombre del error y el código: nunca el cuerpo, la respuesta ni valores del estudio.
        console.error(`[modelo] falló ${contract.label} (${error instanceof Error ? error.name : "UnknownError"}) código=${failure.code}`);
        throw failure;
      }
    },
  };
}
