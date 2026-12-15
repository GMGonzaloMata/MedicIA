import "server-only";
import { Buffer } from "node:buffer";
import { z } from "zod";
import type { RawEcgExtraction } from "../../application/ports/out/raw-ecg-inference";
import { ModelInferenceError } from "../../domain/analysis-errors";

// Parte común de los adaptadores que reciben la extracción cruda de un PDF (E022, SHD y HVI): validación y armado
// del cuerpo, y transporte acotado. Cada adaptador conserva sus huellas y su esquema de respuesta.

const READER_REFERENCE = "git:4ff99ce97a42ff32a47268996f3cedcdabe70c1c";
const LEADS = ["I", "II", "III", "aVR", "aVL", "aVF", "V1", "V2", "V3", "V4", "V5", "V6"] as const;
const MAX_REQUEST_BYTES = 2 * 1024 * 1024;
const MAX_RESPONSE_BYTES = 4096;
const DEADLINE_MS = 30_000;
const measurement = (unit: string) => z.strictObject({ value: z.number().finite().nullable(), unit: z.literal(unit) });
// Contrato propio de analyses: no importa el núcleo de studies. No transforma señal ni imputa.
const rawSchema = z.strictObject({
  contract: z.literal("mortara-extraction.v1"), extractorVersion: z.literal("2"), sourceReference: z.literal(READER_REFERENCE),
  samplingHz: z.literal(500), unit: z.literal("uV"),
  leads: z.array(z.strictObject({ name: z.enum(LEADS), samples: z.array(z.number().finite().refine((n) => Number.isFinite(Math.fround(n)))).length(5000),
    observed: z.array(z.boolean()).length(5000) }).refine((l) => l.samples.every((v, i) => l.observed[i] || v === 0))).length(12)
    .refine((leads) => new Set(leads.map((l) => l.name)).size === 12),
  measurements: z.strictObject({ sex: z.enum(["male", "female"]).nullable(), age: measurement("years"),
    ventricular_rate: measurement("bpm"), atrial_rate: measurement("bpm"), pr_interval: measurement("ms"),
    qrs_duration: measurement("ms"), qt_corrected: measurement("ms") }),
});

/** HTTPS y ruta fija; HTTP solo en loopback cuando la factory lo habilita para desarrollo o pruebas. */
export function parseInferenceEndpoint(endpoint: string, allowLoopbackHttp: boolean): string {
  const fail = () => new ModelInferenceError("MODEL_UNAVAILABLE");
  let url: URL;
  try { url = new URL(endpoint); } catch { throw fail(); }
  const local = allowLoopbackHttp && url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if ((url.protocol !== "https:" && !local) || url.username || url.password || url.hash || url.search || url.pathname !== "/invocations") throw fail();
  return url.href;
}

/** Señal, máscara y seis variables en unidades reales. Ningún identificador viaja al modelo. */
export function rawEcgBody(extraction: RawEcgExtraction): string {
  const parsed = rawSchema.safeParse(extraction);
  if (!parsed.success) throw new ModelInferenceError("INPUT_REJECTED");
  const e = parsed.data;
  // Asociación por nombre, nunca por orden de llegada. El esquema garantiza doce nombres únicos.
  const ordered = LEADS.map((name) => e.leads.find((lead) => lead.name === name));
  const m = e.measurements;
  const body = JSON.stringify({ waveform_uv: ordered.map((l) => l?.samples), observed: ordered.map((l) => l?.observed),
    tabular: { age_at_ecg: m.age.value, sex: m.sex === null ? null : m.sex === "male" ? 1 : 0,
      ventricular_rate: m.ventricular_rate.value, pr_interval: m.pr_interval.value,
      qrs_duration: m.qrs_duration.value, qt_corrected: m.qt_corrected.value } });
  if (Buffer.byteLength(body) > MAX_REQUEST_BYTES) throw new ModelInferenceError("INPUT_REJECTED");
  return body;
}

export type InferenceTransport = (url: string, init: RequestInit) => Promise<Response>;

/** Un solo POST, sin redirecciones ni reintentos. Devuelve el JSON de un 200 o 422; el resto es un fallo. */
export async function postRawEcg({ endpoint, body, transport, signal }: {
  endpoint: string; body: string; transport: InferenceTransport; signal: AbortSignal;
}): Promise<{ status: 200 | 422; value: unknown }> {
  const controller = new AbortController();
  let responseBody: ReadableStream<Uint8Array> | null = null;
  let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;
  let cancelled = false;
  const cancelBody = () => {
    if (cancelled) return;
    cancelled = true;
    void (reader ? reader.cancel() : responseBody?.cancel())?.catch(() => undefined);
  };
  const onCallerAbort = () => controller.abort();
  signal.addEventListener("abort", onCallerAbort, { once: true });
  const timer = setTimeout(() => controller.abort(), DEADLINE_MS);
  let onAbort: () => void = () => undefined;
  const aborted = new Promise<never>((resolve, reject) => {
    void resolve;
    onAbort = () => { cancelBody(); reject(new ModelInferenceError("TIMEOUT")); };
    controller.signal.addEventListener("abort", onAbort, { once: true });
  });
  try {
    const work = async () => {
      let response: Response;
      try {
        response = await transport(endpoint, { method: "POST", redirect: "error", credentials: "omit", cache: "no-store", referrerPolicy: "no-referrer",
          headers: { "Content-Type": "application/json", Accept: "application/json", "Content-Length": String(Buffer.byteLength(body)) },
          body, signal: controller.signal });
      } catch { throw new ModelInferenceError("MODEL_UNAVAILABLE"); }
      responseBody = response.body;
      if (controller.signal.aborted) {
        void responseBody?.cancel().catch(() => undefined);
        throw new ModelInferenceError("TIMEOUT");
      }
      if ([404, 503].includes(response.status)) throw new ModelInferenceError("MODEL_UNAVAILABLE");
      if (![200, 422].includes(response.status) || !/^application\/json(?:\s*;|$)/i.test(response.headers.get("content-type") ?? "")) throw new ModelInferenceError("INTERNAL");
      const length = response.headers.get("content-length");
      if (length !== null && (!/^\d+$/.test(length) || Number(length) > MAX_RESPONSE_BYTES)) throw new ModelInferenceError("INTERNAL");
      if (!responseBody) throw new ModelInferenceError("INTERNAL");
      reader = responseBody.getReader();
      const chunks: Uint8Array[] = [];
      let total = 0;
      while (true) {
        const chunk = await reader.read();
        if (controller.signal.aborted) throw new ModelInferenceError("TIMEOUT");
        if (chunk.done) break;
        total += chunk.value.byteLength;
        if (total > MAX_RESPONSE_BYTES) throw new ModelInferenceError("INTERNAL");
        chunks.push(chunk.value);
      }
      const value: unknown = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks, total)));
      // El control de estados de arriba ya descartó todo lo que no sea 200 o 422; `fetch` lo tipa como número.
      return { status: response.status as 200 | 422, value };
    };
    return await Promise.race([work(), aborted]);
  } catch (error) {
    throw new ModelInferenceError(controller.signal.aborted ? "TIMEOUT" : error instanceof ModelInferenceError ? error.code : "INTERNAL");
  } finally {
    clearTimeout(timer);
    signal.removeEventListener("abort", onCallerAbort);
    controller.signal.removeEventListener("abort", onAbort);
    cancelBody();
    reader?.releaseLock();
  }
}
