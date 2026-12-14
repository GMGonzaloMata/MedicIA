// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

import type { RawEcgExtraction } from "@/modules/analyses/application/ports/out/raw-ecg-inference";
import { createRawEcgInference } from "@/modules/analyses/infrastructure/adapters/create-raw-ecg-inference";
import { createHttpShdInference } from "@/modules/analyses/infrastructure/adapters/http-shd-inference";

const MODEL_SHA = "4438484a85ab405cabd24e084791a88a7154436b2bda016df62c8c007f0c737b";
const PREP_SHA = "f09ae6e7a16f25683d9ed754dc2caa38ead053ea3e264b2ceb2f06ed6d9c972e";
const PROTOCOL_SHA = "39c513c29962a47ef2b210b4379d9ba7130ee789348e0e806c12f66a74747d64";
const E022_MODEL_SHA = "a453f8cbcb580f8ff0e591ba90e872931a658d60e0fedb6184d4a619e9583f96";
const E022_PREP_SHA = "243cdfaa1f71080d38898ee7afa5af153dd1550096f1a5c2a33363ed14e292d9";
const options = { endpoint: "https://shd.internal/invocations", modelSha256: MODEL_SHA, preprocessingSha256: PREP_SHA };
const answer = { status: "scored", model: "shd-fusion", target: "shd_moderate_or_greater", score: 0.17,
  missing_fields: ["pr_interval"], research_only: true, model_sha256: MODEL_SHA, preprocessing_sha256: PREP_SHA, protocol_sha256: PROTOCOL_SHA };

function extraction(): RawEcgExtraction {
  const measure = (value: number | null, unit: string) => ({ value, unit });
  return {
    contract: "mortara-extraction.v1", extractorVersion: "2", sourceReference: "git:4ff99ce97a42ff32a47268996f3cedcdabe70c1c",
    samplingHz: 500, unit: "uV",
    leads: (["I", "II", "III", "aVR", "aVL", "aVF", "V1", "V2", "V3", "V4", "V5", "V6"] as const).map((name) => ({
      name, samples: Array.from({ length: 5000 }, () => 0), observed: Array.from({ length: 5000 }, () => true),
    })),
    measurements: { sex: "female", age: measure(49, "years"), ventricular_rate: measure(68, "bpm"), atrial_rate: measure(null, "bpm"),
      pr_interval: measure(null, "ms"), qrs_duration: measure(96, "ms"), qt_corrected: measure(410, "ms") },
  };
}
const json = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status, headers: { "Content-Type": "application/json" } });
function adapter(response: () => Response | Promise<Response> = () => json(answer)) {
  const transport = vi.fn(async (url: string, init: RequestInit) => { void url; void init; return response(); });
  return { transport, inference: createHttpShdInference({ ...options, fetch: transport }) };
}
const input = () => ({ component: "shd" as const, extraction: extraction(), signal: new AbortController().signal });
afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs(); });

describe("adaptador HTTP de SHD", () => {
  it("envía solo señal, máscara y seis variables, y devuelve procedencia y faltantes", async () => {
    const { inference, transport } = adapter();
    expect(inference.getCapabilities().shd).toEqual({ status: "AVAILABLE", preprocessingReference: `sha256:${PREP_SHA}` });
    expect(await inference.predict(input())).toEqual({ component: "shd", modelName: "shd-fusion", modelVersion: `sha256:${MODEL_SHA}`,
      preprocessingReference: `sha256:${PREP_SHA}`,
      result: { target: "shd_moderate_or_greater", score: 0.17, missingFields: ["pr_interval"], protocolSha256: PROTOCOL_SHA } });
    const body = JSON.parse(String(transport.mock.calls[0]?.[1].body));
    expect(Object.keys(body).sort()).toEqual(["observed", "tabular", "waveform_uv"]);
    expect(body.tabular).toEqual({ age_at_ecg: 49, sex: 0, ventricular_rate: 68, pr_interval: null, qrs_duration: 96, qt_corrected: 410 });
  });

  it.each([
    { ...answer, model_sha256: "0".repeat(64) }, { ...answer, preprocessing_sha256: "0".repeat(64) },
    { ...answer, protocol_sha256: "0".repeat(64) }, { ...answer, score: 1.2 }, { ...answer, missing_fields: ["atrial_rate"] },
    { ...answer, missing_fields: ["sex", "sex"] }, { ...answer, research_only: false }, { ...answer, alert: false },
  ])("rechaza sin puntaje una respuesta que no coincide %#", async (value) => {
    await expect(adapter(() => json(value)).inference.predict(input())).rejects.toMatchObject({ code: "INTERNAL" });
  });

  it.each([
    [422, { status: "unscored", reason: "unsupported_layout" }, "INPUT_REJECTED"],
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
    for (const change of [{ modelSha256: "0".repeat(64) }, { preprocessingSha256: "0".repeat(64) }, { endpoint: "http://shd.internal/invocations" }]) {
      expect(() => createHttpShdInference({ ...options, ...change })).toThrow("El modelo no está disponible.");
    }
  });
});

describe("combinación de modelos configurados", () => {
  function configure(e022: boolean, shd: boolean) {
    vi.stubEnv("E022_INFERENCE_ENDPOINT", e022 ? "https://e022.internal/invocations" : "");
    vi.stubEnv("E022_MODEL_SHA256", E022_MODEL_SHA);
    vi.stubEnv("E022_PREPROCESSING_SHA256", E022_PREP_SHA);
    vi.stubEnv("SHD_INFERENCE_ENDPOINT", shd ? options.endpoint : "");
    vi.stubEnv("SHD_MODEL_SHA256", MODEL_SHA);
    vi.stubEnv("SHD_PREPROCESSING_SHA256", PREP_SHA);
    return createRawEcgInference();
  }

  it("sin ninguno configurado no hay inferencia", () => {
    expect(configure(false, false)).toBeNull();
  });

  it.each([
    [true, false, "AVAILABLE", "NOT_AVAILABLE"],
    [false, true, "NOT_AVAILABLE", "AVAILABLE"],
    [true, true, "AVAILABLE", "AVAILABLE"],
  ])("e022=%s shd=%s declara cada disponibilidad por separado", async (e022, shd, e022Status, shdStatus) => {
    const inference = configure(e022, shd);
    expect(inference?.getCapabilities()).toMatchObject({ echonext: { status: "NOT_AVAILABLE" }, e022: { status: e022Status }, shd: { status: shdStatus } });
    await expect(inference?.predict({ ...input(), component: "echonext" })).rejects.toMatchObject({ code: "MODEL_UNAVAILABLE" });
    if (!shd) await expect(inference?.predict(input())).rejects.toMatchObject({ code: "MODEL_UNAVAILABLE" });
  });
});
