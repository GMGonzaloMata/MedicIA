import { describe, expect, it, vi } from "vitest";

import {
  createConfiguredPdfTraceRenderer,
  createHttpPdfTraceRenderer,
} from "@/modules/studies/infrastructure/adapters/http-pdf-trace-renderer";

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2]);
const ok = { contract: "mortara-trace.v1", pngBase64: PNG.toString("base64") };

function renderer(response: () => Response) {
  const fetch = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(async () => response());
  const adapter = createHttpPdfTraceRenderer({ extractionEndpoint: "https://extractor.test/extract", fetch });
  return { fetch, render: () => adapter?.render({ bytes: new TextEncoder().encode("%PDF-synthetic") }) };
}

describe("renderizador HTTP del trazado", () => {
  it("pide a /render sin redirecciones y devuelve el PNG", async () => {
    const { fetch, render } = renderer(() => Response.json(ok));
    expect(await render()).toEqual(Uint8Array.from(PNG));
    expect(fetch.mock.calls[0]?.[0]).toBe("https://extractor.test/render");
    expect(fetch.mock.calls[0]?.[1]).toMatchObject({ method: "POST", redirect: "error", credentials: "omit" });
  });

  it.each([
    ["documento rechazado", () => Response.json({ contract: "mortara-extraction.v1", error: { code: "PDF_UNSUPPORTED" } }, { status: 422 })],
    ["contrato distinto", () => Response.json({ ...ok, contract: "otro" })],
    ["campos de más", () => Response.json({ ...ok, original: "x" })],
    ["algo que no es PNG", () => Response.json({ ...ok, pngBase64: Buffer.from("%PDF-1.4").toString("base64") })],
    ["respuesta enorme", () => new Response("x".repeat(4 * 1024 * 1024 + 1))],
    ["cuerpo ilegible", () => new Response("no json")],
  ])("no entrega imagen ante %s", async (name, response) => {
    expect(name).toBeTruthy();
    expect(await renderer(response).render()).toBeNull();
  });

  it("un fallo de red tampoco la entrega", async () => {
    expect(await renderer(() => { throw new Error("sin servicio"); }).render()).toBeNull();
  });

  it("exige HTTPS, salvo loopback habilitado en local", () => {
    expect(createHttpPdfTraceRenderer({ extractionEndpoint: "http://extractor.test/extract", allowLoopbackHttp: true })).toBeNull();
    expect(createHttpPdfTraceRenderer({ extractionEndpoint: "http://127.0.0.1:18081/extract" })).toBeNull();
    expect(createHttpPdfTraceRenderer({ extractionEndpoint: "no es una dirección" })).toBeNull();
    expect(createHttpPdfTraceRenderer({ extractionEndpoint: "http://127.0.0.1:18081/extract", allowLoopbackHttp: true })).not.toBeNull();
  });

  it("sin dirección configurada no hay renderizador", () => {
    vi.stubEnv("PDF_EXTRACTION_ENDPOINT", "");
    expect(createConfiguredPdfTraceRenderer()).toBeNull();
    vi.stubEnv("PDF_EXTRACTION_ENDPOINT", "https://extractor.test/extract");
    expect(createConfiguredPdfTraceRenderer()).not.toBeNull();
    vi.unstubAllEnvs();
  });
});
