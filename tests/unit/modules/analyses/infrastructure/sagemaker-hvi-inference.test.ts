// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

import type { RawEcgExtraction } from "@/modules/analyses/application/ports/out/raw-ecg-inference";
import { createRawEcgInference } from "@/modules/analyses/infrastructure/adapters/create-raw-ecg-inference";
import { createSageMakerHviInference } from "@/modules/analyses/infrastructure/adapters/sagemaker-hvi-inference";

const MODEL_SHA = "20b0b768522670d2cc41ded2e392189d28ea6234d022346e4ae862b627e8e53a";
const PREP_SHA = "4d8e3229cea05a618fa099f2c424c3b26f3e6089e66a46f090de2a05569043a7";
const answer = { status: "scored", model: "hvi-combined", target: "lvwt_gte_13_flag", score: 0.36, research_only: true };
const EXPECTED = { component: "hvi", modelName: "hvi-combined", modelVersion: `sha256:${MODEL_SHA}`,
  preprocessingReference: `sha256:${PREP_SHA}`, result: { target: "lvwt_gte_13_flag", score: 0.36 } };

function extraction(sex: "female" | "male" | null = "female"): RawEcgExtraction {
  const measure = (value: number | null, unit: string) => ({ value, unit });
  return {
    contract: "mortara-extraction.v1", extractorVersion: "2", sourceReference: "git:4ff99ce97a42ff32a47268996f3cedcdabe70c1c",
    samplingHz: 500, unit: "uV",
    leads: (["I", "II", "III", "aVR", "aVL", "aVF", "V1", "V2", "V3", "V4", "V5", "V6"] as const).map((name) => ({
      name, samples: Array.from({ length: 5000 }, () => 0), observed: Array.from({ length: 5000 }, () => true),
    })),
    measurements: { sex, age: measure(49, "years"), ventricular_rate: measure(68, "bpm"), atrial_rate: measure(null, "bpm"),
      pr_interval: measure(null, "ms"), qrs_duration: measure(96, "ms"), qt_corrected: measure(410, "ms") },
  };
}

type Send = Parameters<typeof createSageMakerHviInference>[0]["client"]["send"];
const body = (value: unknown) => ({ Body: { transformToString: async () => JSON.stringify(value) } });
function adapter(respond: () => Promise<unknown> = async () => body(answer)) {
  const send = vi.fn<(command: { input: Record<string, unknown> }, options: unknown) => Promise<unknown>>(async () => respond());
  // El simulado cubre solo `send`; los genéricos del SDK no aportan a la prueba.
  const inference = createSageMakerHviInference({ client: { send: send as unknown as Send }, endpointName: "medicia-dev-hvi" });
  return { send, inference };
}
const input = (signal = new AbortController().signal, sex: "female" | "male" | null = "female") =>
  ({ component: "hvi" as const, extraction: extraction(sex), signal });
const failure = (name: string, extra: object = {}) => Object.assign(new Error("detalle privado"), { name }, extra);
const rejected = (reason: string) => failure("ModelError", { OriginalStatusCode: 422, OriginalMessage: JSON.stringify({ status: "unscored", reason }) });

afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });

describe("adaptador de HVI en SageMaker", () => {
  it("envía solo señal, máscara y seis variables, y devuelve la procedencia fijada", async () => {
    const { inference, send } = adapter();
    expect(inference.getCapabilities().hvi).toEqual({ status: "AVAILABLE", preprocessingReference: `sha256:${PREP_SHA}` });
    expect(await inference.predict(input())).toEqual(EXPECTED);
    const sent = send.mock.calls[0]?.[0].input;
    expect(sent?.EndpointName).toBe("medicia-dev-hvi");
    const payload = JSON.parse(String(sent?.Body));
    expect(Object.keys(payload).sort()).toEqual(["observed", "tabular", "waveform_uv"]);
    expect(payload.tabular.sex).toBe(0);
  });

  it.each([
    ["entrada rechazada", rejected("invalid_observed_signal"), "INPUT_REJECTED"],
    ["sexo no reconocido", rejected("missing_sex"), "INPUT_REJECTED"],
    ["422 no reconocido", failure("ModelError", { OriginalStatusCode: 422, OriginalMessage: "<html>" }), "INTERNAL"],
    ["motivo desconocido", rejected("otro"), "INTERNAL"],
    ["contenedor sin servicio", failure("ModelError", { OriginalStatusCode: 503 }), "MODEL_UNAVAILABLE"],
    ["punto apagado", failure("ValidationError"), "MODEL_UNAVAILABLE"],
    ["sin permiso", failure("AccessDeniedException"), "MODEL_UNAVAILABLE"],
    ["sin red", failure("Error", { code: "ENOTFOUND" }), "MODEL_UNAVAILABLE"],
    ["demora", failure("TimeoutError"), "TIMEOUT"],
    ["cualquier otro", failure("Otro"), "INTERNAL"],
  ])("sin puntaje ante %s, y sin registrar nada", async (name, error, code) => {
    const logs = [vi.spyOn(console, "error"), vi.spyOn(console, "warn"), vi.spyOn(console, "log"), vi.spyOn(console, "info")];
    logs.forEach((log) => log.mockImplementation(() => undefined));
    await expect(adapter(async () => { throw error; }).inference.predict(input())).rejects.toMatchObject({ code });
    expect(JSON.stringify(logs.map((log) => log.mock.calls)), name).not.toContain("detalle privado");
  });

  it("no registra nada en consola ni con un resultado correcto", async () => {
    const logs = [vi.spyOn(console, "error"), vi.spyOn(console, "warn"), vi.spyOn(console, "log"), vi.spyOn(console, "info")];
    await adapter().inference.predict(input());
    logs.forEach((log) => expect(log).not.toHaveBeenCalled());
  });

  it.each([
    { ...answer, model: "e022-combined" }, { ...answer, target: "lvef_lte_45" }, { ...answer, score: 1.2 },
    { ...answer, research_only: false }, { ...answer, alert: false },
  ])("rechaza una respuesta que no coincide %#", async (value) => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    await expect(adapter(async () => body(value)).inference.predict(input())).rejects.toMatchObject({ code: "INTERNAL" });
  });

  it("rechaza una respuesta vacía", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    await expect(adapter(async () => ({})).inference.predict(input())).rejects.toMatchObject({ code: "INTERNAL" });
  });

  it("no invoca si ya se canceló ni para otro componente", async () => {
    const { inference, send } = adapter();
    await expect(inference.predict(input(AbortSignal.abort()))).rejects.toMatchObject({ code: "TIMEOUT" });
    await expect(inference.predict({ ...input(), component: "e022" })).rejects.toMatchObject({ code: "MODEL_UNAVAILABLE" });
    expect(send).not.toHaveBeenCalled();
  });
});

describe("configuración desplegada de HVI", () => {
  it("usa SageMaker con nombre y región, y no elige entre dos formas a la vez", () => {
    for (const name of ["E022", "SHD"]) {
      vi.stubEnv(`${name}_INFERENCE_ENDPOINT`, "");
      vi.stubEnv(`${name}_SAGEMAKER_ENDPOINT_NAME`, "");
    }
    vi.stubEnv("HVI_INFERENCE_ENDPOINT", "");
    vi.stubEnv("HVI_SAGEMAKER_ENDPOINT_NAME", "medicia-dev-hvi");
    vi.stubEnv("AWS_REGION", "");
    expect(createRawEcgInference()).toBeNull();
    vi.stubEnv("AWS_REGION", "sa-east-1");
    expect(createRawEcgInference()?.getCapabilities()).toMatchObject({
      hvi: { status: "AVAILABLE" }, e022: { status: "NOT_AVAILABLE" }, shd: { status: "NOT_AVAILABLE", reason: "SHD_NOT_CONFIGURED" } });
    vi.stubEnv("HVI_INFERENCE_ENDPOINT", "https://hvi.internal/invocations");
    expect(createRawEcgInference()).toBeNull();
  });
});
