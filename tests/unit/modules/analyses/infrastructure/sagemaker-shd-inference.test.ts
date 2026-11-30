// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

import type { RawEcgExtraction } from "@/modules/analyses/application/ports/out/raw-ecg-inference";
import { createRawEcgInference } from "@/modules/analyses/infrastructure/adapters/create-raw-ecg-inference";
import { createSageMakerShdInference } from "@/modules/analyses/infrastructure/adapters/sagemaker-shd-inference";
import { createConfiguredPdfExtraction } from "@/modules/studies/infrastructure/adapters/create-configured-pdf-extraction";
import { createConfiguredPdfTraceRenderer } from "@/modules/studies/infrastructure/adapters/http-pdf-trace-renderer";

const MODEL_SHA = "4438484a85ab405cabd24e084791a88a7154436b2bda016df62c8c007f0c737b";
const PREP_SHA = "f09ae6e7a16f25683d9ed754dc2caa38ead053ea3e264b2ceb2f06ed6d9c972e";
const PROTOCOL_SHA = "39c513c29962a47ef2b210b4379d9ba7130ee789348e0e806c12f66a74747d64";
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

type Send = Parameters<typeof createSageMakerShdInference>[0]["client"]["send"];
const body = (value: unknown) => ({ Body: { transformToString: async () => JSON.stringify(value) } });
function adapter(respond: () => Promise<unknown> = async () => body(answer)) {
  const send = vi.fn<(command: { input: Record<string, unknown> }, options: unknown) => Promise<unknown>>(async () => respond());
  // El simulado cubre solo `send`; los genéricos del SDK no aportan a la prueba.
  const inference = createSageMakerShdInference({ client: { send: send as unknown as Send }, endpointName: "medicia-dev-shd" });
  return { send, inference };
}
const input = (signal = new AbortController().signal) => ({ component: "shd" as const, extraction: extraction(), signal });
const failure = (name: string, extra: object = {}) => Object.assign(new Error("detalle privado"), { name }, extra);

afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });

describe("adaptador de SHD en SageMaker", () => {
  it("envía solo señal, máscara y seis variables, y devuelve la misma procedencia que en local", async () => {
    const { inference, send } = adapter();
    expect(inference.getCapabilities().shd).toEqual({ status: "AVAILABLE", preprocessingReference: `sha256:${PREP_SHA}` });
    expect(await inference.predict(input())).toMatchObject({ component: "shd", modelVersion: `sha256:${MODEL_SHA}`,
      result: { score: 0.17, missingFields: ["pr_interval"], protocolSha256: PROTOCOL_SHA } });
    const sent = send.mock.calls[0]?.[0].input;
    expect(sent?.EndpointName).toBe("medicia-dev-shd");
    expect(Object.keys(JSON.parse(String(sent?.Body))).sort()).toEqual(["observed", "tabular", "waveform_uv"]);
  });

  it.each([
    ["entrada rechazada", failure("ModelError", { OriginalStatusCode: 422, OriginalMessage: JSON.stringify({ status: "unscored", reason: "unsupported_layout" }) }), "INPUT_REJECTED"],
    ["422 no reconocido", failure("ModelError", { OriginalStatusCode: 422, OriginalMessage: "<html>" }), "INTERNAL"],
    ["contenedor sin servicio", failure("ModelError", { OriginalStatusCode: 503 }), "MODEL_UNAVAILABLE"],
    ["punto apagado", failure("ValidationError"), "MODEL_UNAVAILABLE"],
    ["sin permiso", failure("AccessDeniedException"), "MODEL_UNAVAILABLE"],
    ["sin red", failure("Error", { code: "ENOTFOUND" }), "MODEL_UNAVAILABLE"],
    ["demora", failure("TimeoutError"), "TIMEOUT"],
    ["cualquier otro", failure("Otro"), "INTERNAL"],
  ])("sin puntaje ante %s, y sin registrar el detalle", async (name, error, code) => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    await expect(adapter(async () => { throw error; }).inference.predict(input())).rejects.toMatchObject({ code });
    expect(JSON.stringify(log.mock.calls), name).not.toContain("detalle privado");
  });

  it("rechaza una respuesta con otra huella o vacía", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    await expect(adapter(async () => body({ ...answer, model_sha256: "0".repeat(64) })).inference.predict(input())).rejects.toMatchObject({ code: "INTERNAL" });
    await expect(adapter(async () => ({})).inference.predict(input())).rejects.toMatchObject({ code: "INTERNAL" });
  });

  it("no invoca si ya se canceló ni para otro componente", async () => {
    const { inference, send } = adapter();
    await expect(inference.predict(input(AbortSignal.abort()))).rejects.toMatchObject({ code: "TIMEOUT" });
    await expect(inference.predict({ ...input(), component: "e022" })).rejects.toMatchObject({ code: "MODEL_UNAVAILABLE" });
    expect(send).not.toHaveBeenCalled();
  });
});

describe("configuración desplegada", () => {
  it("usa SageMaker con nombre y región, y no elige entre dos formas a la vez", () => {
    vi.stubEnv("E022_INFERENCE_ENDPOINT", "");
    vi.stubEnv("SHD_INFERENCE_ENDPOINT", "");
    vi.stubEnv("SHD_SAGEMAKER_ENDPOINT_NAME", "medicia-dev-shd");
    vi.stubEnv("AWS_REGION", "");
    expect(createRawEcgInference()).toBeNull();
    vi.stubEnv("AWS_REGION", "sa-east-1");
    expect(createRawEcgInference()?.getCapabilities().shd?.status).toBe("AVAILABLE");
    vi.stubEnv("SHD_INFERENCE_ENDPOINT", "https://shd.internal/invocations");
    expect(createRawEcgInference()).toBeNull();
  });

  it("en producción admite el extractor en loopback solo con la variable explícita", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("PDF_E022_LOCAL_SYNTHETIC", "1");
    vi.stubEnv("PDF_EXTRACTION_ENDPOINT", "http://127.0.0.1:8081/extract");
    expect(createConfiguredPdfExtraction()).toBeNull();
    expect(createConfiguredPdfTraceRenderer()).toBeNull();
    vi.stubEnv("PDF_EXTRACTION_ALLOW_LOOPBACK", "1");
    expect(createConfiguredPdfExtraction()).not.toBeNull();
    expect(createConfiguredPdfTraceRenderer()).not.toBeNull();
    // Ni así se acepta otro equipo sin cifrado.
    vi.stubEnv("PDF_EXTRACTION_ENDPOINT", "http://extractor.interno/extract");
    expect(createConfiguredPdfExtraction()).toBeNull();
    expect(createConfiguredPdfTraceRenderer()).toBeNull();
  });
});
