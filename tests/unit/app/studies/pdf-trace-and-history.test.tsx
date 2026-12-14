import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { IntegratedHistory } from "@/app/(dashboard)/_studies/_components/analysis/integrated-history";
import { PdfAnalysisSection } from "@/app/(dashboard)/_studies/_components/analysis/pdf-analysis-section";
import { PdfTraceImage } from "@/app/(dashboard)/_studies/_components/viewer/pdf-trace-image";
import { PdfTraceSection } from "@/app/(dashboard)/_studies/_components/viewer/pdf-trace-section";

const mocks = vi.hoisted(() => ({ list: vi.fn(), trace: vi.fn() }));
vi.mock("@/modules/analyses/composition", () => ({ createIntegratedHistoryQuery: () => mocks.list }));
vi.mock("@/modules/studies/composition", () => ({ getConfiguredStudyTraceImage: mocks.trace }));
// eslint-disable-next-line @typescript-eslint/naming-convention -- el simulado repite el nombre del componente.
vi.mock("@/app/(dashboard)/_studies/_components/analysis/integrated-analysis-section", () => ({ IntegratedAnalysisSection: ({ analysisId }: { analysisId?: string }) => <p>Informe: {analysisId ?? "ninguno"}</p> }));
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const actor = { tenantId: "t", userId: "u", kind: "PATIENT", patientId: "p" } as const;
const items = [
  { id: "new", requestedAt: new Date("2026-11-30T12:00:00Z"), requestedBy: { kind: "PATIENT" }, state: "PARTIAL" },
  { id: "old", requestedAt: new Date("2026-11-29T12:00:00Z"), requestedBy: { kind: "DOCTOR", fullName: "Dra. Sintética" }, state: "FAILED" },
] as const;

describe("imagen del trazado", () => {
  it("describe la imagen sin interpretarla y permite ampliarla", () => {
    render(<PdfTraceImage src="data:image/png;base64,AAAA" />);
    const image = screen.getByRole("img", { name: "Imagen del trazado del electrocardiograma tal como lo imprimió el equipo" });
    expect(image.className).toContain("w-full");
    fireEvent.click(screen.getByRole("button", { name: "Ampliar imagen" }));
    expect(image.className).toContain("max-w-none");
    expect(screen.getByRole("button", { name: "Ajustar al ancho" }).getAttribute("aria-pressed")).toBe("true");
  });

  it("embebe la imagen autorizada", async () => {
    mocks.trace.mockResolvedValueOnce({ status: "READY", png: new Uint8Array([1, 2, 3]) });
    render(await PdfTraceSection({ actor, studyId: "s" }));
    expect(screen.getByRole("img").getAttribute("src")).toBe("data:image/png;base64,AQID");
  });

  it.each(["UNAVAILABLE", "NO_ACCESS", "ERROR"])("sin imagen (%s) lo dice y no muestra nada del documento", async (status) => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    if (status === "ERROR") mocks.trace.mockRejectedValueOnce(new Error("detalle privado"));
    else mocks.trace.mockResolvedValueOnce({ status });
    const { container } = render(await PdfTraceSection({ actor, studyId: "s" }));
    expect(screen.getByText(/El trazado no está disponible/)).toBeTruthy();
    expect(screen.queryByRole("img")).toBeNull();
    expect(container.textContent).not.toContain("detalle privado");
  });
});

describe("historial del informe integrado", () => {
  it("muestra fecha, solicitante, estado escrito y el elegido", () => {
    render(<IntegratedHistory studyId="s" items={[...items]} selectedId="old" />);
    const entries = screen.getAllByRole("listitem");
    expect(entries[0]?.textContent).toContain("Parcial");
    expect(entries[1]?.textContent).toMatch(/Falló.*Dra\. Sintética/);
    expect(entries[1]?.getAttribute("aria-current")).toBe("true");
    expect(screen.getAllByRole("link")[0]?.getAttribute("href")).toBe("/studies/s?analysisId=new");
  });

  it("sin análisis lo dice", () => {
    render(<IntegratedHistory studyId="s" items={[]} selectedId={null} />);
    expect(screen.getByText("Todavía no hay análisis de este estudio.")).toBeTruthy();
  });

  it("sin pedido elegido muestra el más reciente", async () => {
    mocks.list.mockResolvedValueOnce(items);
    render(await PdfAnalysisSection({ actor, studyId: "s" }));
    expect(screen.getByText("Informe: new")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("avisa si el pedido no es de este estudio antes de mostrar otro", async () => {
    mocks.list.mockResolvedValueOnce(items);
    render(await PdfAnalysisSection({ actor, studyId: "s", analysisId: "ajeno" }));
    expect(screen.getByRole("alert").textContent).toContain("no está disponible. Te mostramos el más reciente.");
    expect(screen.getByText("Informe: new")).toBeTruthy();
  });

  it("si no puede leer el historial conserva el pedido elegido", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    mocks.list.mockRejectedValueOnce(new Error("sin base"));
    render(await PdfAnalysisSection({ actor, studyId: "s", analysisId: "old" }));
    expect(screen.getByText("Informe: old")).toBeTruthy();
    expect(screen.getByRole("alert").textContent).toContain("No pudimos leer el historial");
  });
});
