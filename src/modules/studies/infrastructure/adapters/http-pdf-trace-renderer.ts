import "server-only";
import { Buffer } from "node:buffer";
import { randomUUID } from "node:crypto";
import { z } from "zod";

import type { PdfTraceRenderer } from "../../application/ports/out/pdf-trace-renderer";

const MAX_RESPONSE_BYTES = 4 * 1024 * 1024;
const DEADLINE_MS = 20_000;
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const responseSchema = z.strictObject({ contract: z.literal("mortara-trace.v1"), pngBase64: z.base64() });

interface HttpPdfTraceRendererOptions {
  // La dirección del extractor (`…/extract`); el renderizado vive al lado, en `…/render`.
  extractionEndpoint: string;
  allowLoopbackHttp?: boolean;
  fetch?: (url: string, init: RequestInit) => Promise<Response>;
}

/** null si la configuración no es segura: HTTPS, o HTTP en loopback solo cuando la factory lo habilita. */
export function createHttpPdfTraceRenderer({ extractionEndpoint, allowLoopbackHttp, fetch }: HttpPdfTraceRendererOptions): PdfTraceRenderer | null {
  let url: URL;
  try { url = new URL("render", extractionEndpoint); } catch { return null; }
  const local = allowLoopbackHttp === true && url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if ((url.protocol !== "https:" && !local) || url.username || url.password) return null;
  const transport = fetch ?? globalThis.fetch;

  return {
    async render({ bytes }) {
      // Un fallo del servicio no dice nada útil a quien consulta y no debe registrar contenido del documento.
      try {
        const response = await transport(url.href, {
          method: "POST", redirect: "error", credentials: "omit", cache: "no-store", referrerPolicy: "no-referrer",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          // El servicio comparte el formato de pedido del extractor.
          body: JSON.stringify({ contract: "mortara-extraction.v1", pdfBase64: Buffer.from(bytes).toString("base64"), requestId: randomUUID() }),
          signal: AbortSignal.timeout(DEADLINE_MS),
        });
        if (response.status !== 200 || Number(response.headers.get("content-length") ?? 0) > MAX_RESPONSE_BYTES) return null;
        const raw = await response.arrayBuffer();
        if (raw.byteLength > MAX_RESPONSE_BYTES) return null;
        const parsed = responseSchema.safeParse(JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(raw)));
        if (!parsed.success) return null;
        const png = Buffer.from(parsed.data.pngBase64, "base64");
        return png.subarray(0, PNG_SIGNATURE.length).equals(PNG_SIGNATURE) ? Uint8Array.from(png) : null;
      } catch {
        return null;
      }
    },
  };
}

/** Configuración exclusiva de servidor, la misma dirección que usa la extracción. */
export function createConfiguredPdfTraceRenderer(): PdfTraceRenderer | null {
  const extractionEndpoint = process.env.PDF_EXTRACTION_ENDPOINT;
  if (!extractionEndpoint) return null;
  return createHttpPdfTraceRenderer({
    extractionEndpoint,
    // Desplegada, el extractor corre en el mismo servidor: se habilita aparte y solo vale para loopback.
    allowLoopbackHttp: process.env.PDF_EXTRACTION_ALLOW_LOOPBACK === "1" ||
      (process.env.PDF_E022_LOCAL_SYNTHETIC === "1" && ["development", "test"].includes(process.env.NODE_ENV ?? "")),
  });
}
