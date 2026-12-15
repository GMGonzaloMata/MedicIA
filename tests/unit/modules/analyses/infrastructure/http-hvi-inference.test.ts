// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

import type { RawEcgExtraction } from "@/modules/analyses/application/ports/out/raw-ecg-inference";
import { createRawEcgInference } from "@/modules/analyses/infrastructure/adapters/create-raw-ecg-inference";
import { createHttpHviInference } from "@/modules/analyses/infrastructure/adapters/http-hvi-inference";

const MODEL_SHA = "20b0b768522670d2cc41ded2e392189d28ea6234d022346e4ae862b627e8e53a";
const PREP_SHA = "4d8e3229cea05a618fa099f2c424c3b26f3e6089e66a46f090de2a05569043a7";
const answer = { status: "scored", model: "hvi-combined", target: "lvwt_gte_13_flag", score: 0.36, research_only: true };
const EXPECTED = { component: "hvi", modelName: "hvi-combined", modelVersion: `sha256:${MODEL_SHA}`,
  preprocessingReference: `sha256:${PREP_SHA}`, result: { target: "lvwt_gte_13_flag", score: 0.36 } };
const options = { endpoint: "https://hvi.internal/invocations", modelSha256: MODEL_SHA, preprocessingSha256: PREP_SHA };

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
const json = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status, headers: { "Content-Type": "application/json" } });
function adapter(response: () => Response | Promise<Response> = () => json(answer)) {
  const transport = vi.fn(async (url: string, init: RequestInit) => { void url; void init; return response(); });
  return { transport, inference: createHttpHviInference({ ...options, fetch: transport }) };
}
const input = (sex: "female" | "male" | null = "female") =>
  ({ component: "hvi" as const, extraction: extraction(sex), signal: new AbortController().signal });
afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs(); });

describe("adaptador HTTP de HVI", () => {
  it("envía solo señal, máscara y seis variables, y devuelve la procedencia fijada", async () => {
    const { inference, transport } = adapter();
    expect(inference.getCapabilities().hvi).toEqual({ status: "AVAILABLE", preprocessingReference: `sha256:${PREP_SHA}` });
    expect(await inference.predict(input())).toEqual(EXPECTED);
    const body = JSON.parse(String(transport.mock.calls[0]?.[1].body));
    expect(Object.keys(body).sort()).toEqual(["observed", "tabular", "waveform_uv"]);
    expect(body.tabular).toEqual({ age_at_ecg: 49, sex: 0, ventricular_rate: 68, pr_interval: null, qrs_duration: 96, qt_corrected: 410 });
    await adapter().inference.predict(input("male"));
  });

  it.each([
    { ...answer, model: "e022-combined" }, { ...answer, target: "lvef_lte_45" }, { ...answer, score: 1.2 },
    { ...answer, research_only: false }, { ...answer, alert: false },
  ])("rechaza sin puntaje una respuesta que no coincide %#", async (value) => {
    await expect(adapter(() => json(value)).inference.predict(input())).rejects.toMatchObject({ code: "INTERNAL" });
  });

  it.each([
    [422, { status: "unscored", reason: "missing_sex" }, "INPUT_REJECTED"],
    [422, { status: "unscored", reason: "invalid_observed_signal" }, "INPUT_REJECTED"],
    [422, { status: "unscored", reason: "otro" }, "INTERNAL"],
    [404, {}, "MODEL_UNAVAILABLE"],
    [503, {}, "MODEL_UNAVAILABLE"],
    [500, {}, "INTERNAL"],
    [200, { ...answer, extra: "x".repeat(5000) }, "INTERNAL"],
  ])("traduce la respuesta %s %#", async (status, value, code) => {
    await expect(adapter(() => json(value, status)).inference.predict(input())).rejects.toMatchObject({ code });
  });

  it("corta a los 30 s", async () => {
    vi.useFakeTimers();
    const pending = adapter(() => new Promise(() => undefined)).inference.predict(input());
    const check = expect(pending).rejects.toMatchObject({ code: "TIMEOUT" });
    await vi.advanceTimersByTimeAsync(30_000);
    await check;
  });

  it("no atiende otros componentes", async () => {
    const { inference, transport } = adapter();
    await expect(inference.predict({ ...input(), component: "e022" })).rejects.toMatchObject({ code: "MODEL_UNAVAILABLE" });
    expect(transport).not.toHaveBeenCalled();
  });

  it("no se habilita con huellas ajenas ni con HTTP fuera de loopback", () => {
    for (const change of [{ modelSha256: "0".repeat(64) }, { preprocessingSha256: "0".repeat(64) }, { endpoint: "http://hvi.internal/invocations" }]) {
      expect(() => createHttpHviInference({ ...options, ...change })).toThrow("El modelo no está disponible.");
    }
  });
});

describe("combinación de modelos con HVI", () => {
  function configure(hvi: boolean, shd: boolean) {
    vi.stubEnv("E022_INFERENCE_ENDPOINT", "");
    vi.stubEnv("E022_SAGEMAKER_ENDPOINT_NAME", "");
    vi.stubEnv("SHD_SAGEMAKER_ENDPOINT_NAME", "");
    vi.stubEnv("SHD_INFERENCE_ENDPOINT", shd ? "https://shd.internal/invocations" : "");
    vi.stubEnv("SHD_MODEL_SHA256", "4438484a85ab405cabd24e084791a88a7154436b2bda016df62c8c007f0c737b");
    vi.stubEnv("SHD_PREPROCESSING_SHA256", "f09ae6e7a16f25683d9ed754dc2caa38ead053ea3e264b2ceb2f06ed6d9c972e");
    vi.stubEnv("HVI_SAGEMAKER_ENDPOINT_NAME", "");
    vi.stubEnv("HVI_INFERENCE_ENDPOINT", hvi ? options.endpoint : "");
    vi.stubEnv("HVI_MODEL_SHA256", MODEL_SHA);
    vi.stubEnv("HVI_PREPROCESSING_SHA256", PREP_SHA);
    return createRawEcgInference();
  }

  it("sin ninguno configurado no hay inferencia", () => {
    expect(configure(false, false)).toBeNull();
  });

  it("HVI solo: figura disponible y los demás no", async () => {
    const inference = configure(true, false);
    expect(inference?.getCapabilities()).toMatchObject({
      echonext: { status: "NOT_AVAILABLE" }, e022: { status: "NOT_AVAILABLE" },
      shd: { status: "NOT_AVAILABLE", reason: "SHD_NOT_CONFIGURED" }, hvi: { status: "AVAILABLE" } });
    await expect(inference?.predict({ ...input(), component: "shd" })).rejects.toMatchObject({ code: "MODEL_UNAVAILABLE" });
  });

  it("SHD sin HVI: HVI figura no configurado y no se simula", async () => {
    const inference = configure(false, true);
    expect(inference?.getCapabilities()).toMatchObject({ shd: { status: "AVAILABLE" }, hvi: { status: "NOT_AVAILABLE", reason: "HVI_NOT_CONFIGURED" } });
    await expect(inference?.predict(input())).rejects.toMatchObject({ code: "MODEL_UNAVAILABLE" });
  });

  it("con huellas de HVI ajenas no se habilita", () => {
    vi.stubEnv("HVI_MODEL_SHA256", "0".repeat(64));
    vi.stubEnv("E022_INFERENCE_ENDPOINT", "");
    vi.stubEnv("SHD_INFERENCE_ENDPOINT", "");
    vi.stubEnv("SHD_SAGEMAKER_ENDPOINT_NAME", "");
    vi.stubEnv("E022_SAGEMAKER_ENDPOINT_NAME", "");
    vi.stubEnv("HVI_SAGEMAKER_ENDPOINT_NAME", "");
    vi.stubEnv("HVI_INFERENCE_ENDPOINT", options.endpoint);
    vi.stubEnv("HVI_PREPROCESSING_SHA256", PREP_SHA);
    expect(createRawEcgInference()).toBeNull();
  });
});
