import "server-only";

import type { RawEcgInference } from "../../application/ports/out/raw-ecg-inference";
import { E022_CAPABILITIES, rejectedE022Input, toE022Execution } from "./e022-contract";
import { createSageMakerRawEcgInference, type SageMakerRawEcgOptions } from "./sagemaker-raw-ecg";

/** E022 en su punto de inferencia. */
export function createSageMakerE022Inference(options: SageMakerRawEcgOptions): RawEcgInference {
  return createSageMakerRawEcgInference({ component: "e022", label: "E022", capabilities: E022_CAPABILITIES,
    rejectedInput: rejectedE022Input, toExecution: toE022Execution }, options);
}
