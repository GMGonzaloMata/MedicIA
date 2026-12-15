// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

import type { RawEcgExtraction } from "@/modules/analyses/application/ports/out/raw-ecg-inference";
import { createRawEcgInference } from "@/modules/analyses/infrastructure/adapters/create-raw-ecg-inference";
import { createSageMakerE022Inference } from "@/modules/analyses/infrastructure/adapters/sagemaker-e022-inference";

const MODEL_SHA = "a453f8cbcb580f8ff0e591ba90e872931a658d60e0fedb6184d4a619e9583f96";
const PREP_SHA = "243cdfaa1f71080d38898ee7afa5af153dd1550096f1a5c2a33363ed14e292d9";
const answer = { status: "scored", model: "e022-combined", target: "lvef_lte_45", score: 0.31, research_only: true };

function extraction(): RawEcgExtraction {
  const measure = (value: number | null, unit: string) => ({ value, unit });
  return {
    contract: "mortara-extraction.v1", extractorVersion: "2", sourceReference: "git:4ff99ce97a42ff32a47268996f3cedcdabe70c1c",
    samplingHz: 500, unit: "uV",
    leads: (["I", "II", "III", "aVR", "aVL", "aVF", "V1", "V2", "V3", "V4", "V5", "V6"] as const).map((name) => ({
      name, samples: Array.from({ length: 5000 }, () => 0), observed: Array.from({ length: 5000 }, () => true),
    })),
    measurements: { sex: "male", age: measure(64, "years"), ventricular_rate: measure(70, "bpm"), atrial_rate: measure(null, "bpm"),
      pr_interval: measure(null, "ms"), qrs_duration: measure(102, "ms"), qt_corrected: measure(410, "ms") },
  };
}

type Send = Parameters<typeof createSageMakerE022Inference>[0]["client"]["send"];
const body = (value: unknown) => ({ Body: { transformToString: async () => JSON.stringify(value) } });
function adapter(respond: () => Promise<unknown> = async () => body(answer)) {
  const send = vi.fn<(command: { input: Record<string, unknown> }, options: unknown) => Promise<unknown>>(async () => respond());
  // El simulado cubre solo `send`; los genéricos del SDK no aportan a la prueba.
  const inference = createSageMakerE022Inference({ client: { send: send as unknown as Send }, endpointName: "medicia-dev-e022" });
  return { send, inference };
}
const input = (signal = new AbortController().signal) => ({ component: "e022" as const, extraction: extraction(), signal });
const failure = (name: string, extra: object = {}) => Object.assign(new Error("detalle privado"), { name }, extra);

afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });

describe("adaptador de E022 en SageMaker", () => {
  it("envía solo señal, máscara y seis variables, y devuelve la misma procedencia que por HTTP", async () => {
    const { inference, send } = adapter();
    expect(inference.getCapabilities().e022).toEqual({ status: "AVAILABLE", preprocessingReference: `sha256:${PREP_SHA}` });
    expect(await inference.predict(input())).toEqual({ component: "e022", modelName: "e022-combined",
      modelVersion: `sha256:${MODEL_SHA}`, preprocessingReference: `sha256:${PREP_SHA}`,
      result: { target: "lvef_lte_45", score: 0.31 } });
    const sent = send.mock.calls[0]?.[0].input;
    expect(sent?.EndpointName).toBe("medicia-dev-e022");
    expect(Object.keys(JSON.parse(String(sent?.Body))).sort()).toEqual(["observed", "tabular", "waveform_uv"]);
  });

  it.each([
    ["entrada rechazada", failure("ModelError", { OriginalStatusCode: 422, OriginalMessage: JSON.stringify({ status: "unscored", reason: "invalid_observed_signal" }) }), "INPUT_REJECTED"],
    ["422 no reconocido", failure("ModelError", { OriginalStatusCode: 422, OriginalMessage: "<html>" }), "INTERNAL"],
    ["punto apagado", failure("ValidationError"), "MODEL_UNAVAILABLE"],
    ["demora", failure("TimeoutError"), "TIMEOUT"],
  ])("sin puntaje ante %s, y sin registrar el detalle", async (name, error, code) => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    await expect(adapter(async () => { throw error; }).inference.predict(input())).rejects.toMatchObject({ code });
    expect(JSON.stringify(log.mock.calls), name).not.toContain("detalle privado");
  });

  it("rechaza una respuesta de otro modelo y no invoca para otro componente", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    await expect(adapter(async () => body({ ...answer, model: "otro" })).inference.predict(input())).rejects.toMatchObject({ code: "INTERNAL" });
    const { inference, send } = adapter();
    await expect(inference.predict({ ...input(), component: "shd" })).rejects.toMatchObject({ code: "MODEL_UNAVAILABLE" });
    expect(send).not.toHaveBeenCalled();
  });
});

describe("configuración desplegada de E022", () => {
  it("usa SageMaker con nombre y región, convive con SHD y no elige entre dos formas a la vez", () => {
    vi.stubEnv("E022_INFERENCE_ENDPOINT", "");
    vi.stubEnv("SHD_INFERENCE_ENDPOINT", "");
    vi.stubEnv("SHD_SAGEMAKER_ENDPOINT_NAME", "");
    vi.stubEnv("E022_SAGEMAKER_ENDPOINT_NAME", "medicia-dev-e022");
    vi.stubEnv("AWS_REGION", "");
    expect(createRawEcgInference()).toBeNull();
    vi.stubEnv("AWS_REGION", "sa-east-1");
    expect(createRawEcgInference()?.getCapabilities()).toMatchObject({ e022: { status: "AVAILABLE" }, shd: { status: "NOT_AVAILABLE" } });
    vi.stubEnv("SHD_SAGEMAKER_ENDPOINT_NAME", "medicia-dev-shd");
    expect(createRawEcgInference()?.getCapabilities()).toMatchObject({ e022: { status: "AVAILABLE" }, shd: { status: "AVAILABLE" } });
    vi.stubEnv("E022_INFERENCE_ENDPOINT", "https://e022.internal/invocations");
    expect(createRawEcgInference()?.getCapabilities().e022.status).toBe("NOT_AVAILABLE");
  });
});
