import "server-only";

import type { RawEcgInference } from "../../application/ports/out/raw-ecg-inference";
import { createSageMakerRawEcgInference, type SageMakerRawEcgOptions } from "./sagemaker-raw-ecg";
import { SHD_CAPABILITIES, rejectedShdInput, toShdExecution } from "./shd-contract";

/** SHD en su punto de inferencia. */
export function createSageMakerShdInference(options: SageMakerRawEcgOptions): RawEcgInference {
  return createSageMakerRawEcgInference({ component: "shd", label: "SHD", capabilities: SHD_CAPABILITIES,
    rejectedInput: rejectedShdInput, toExecution: toShdExecution }, options);
}
