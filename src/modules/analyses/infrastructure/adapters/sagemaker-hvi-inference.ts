import "server-only";

import type { RawEcgInference } from "../../application/ports/out/raw-ecg-inference";
import { HVI_CAPABILITIES, rejectedHviInput, toHviExecution } from "./hvi-contract";
import { createSageMakerRawEcgInference, type SageMakerRawEcgOptions } from "./sagemaker-raw-ecg";

/** HVI en su punto de inferencia. */
export function createSageMakerHviInference(options: SageMakerRawEcgOptions): RawEcgInference {
  return createSageMakerRawEcgInference({ component: "hvi", label: "HVI", capabilities: HVI_CAPABILITIES,
    rejectedInput: rejectedHviInput, toExecution: toHviExecution }, options);
}
