import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { UnifiedReport } from "@/app/(dashboard)/_studies/_components/analysis/unified-report";
import { createUnifiedReport, publishUnifiedReport } from "@/modules/analyses/domain/unified-report";

const AT = "2026-12-15T12:00:00.000Z";
const HVI_TITLE = "Hipertrofia, pared ≥ 13 mm (HVI)";
const E022_TITLE = "FEVI ≤45 % (E022)";
const REGION = "Resultado del análisis";

function publication({ e022 = false, hviFailed = false, withHvi = true } = {}) {
  const base = createUnifiedReport({ analysisId: "analysis-visible", studyId: "study-visible", requestedByUserId: "PRIVATE", requestedAt: AT,
    capabilities: { echonext: { status: "NOT_AVAILABLE", reason: "PRIVATE" },
      e022: e022 ? { status: "AVAILABLE" } : { status: "NOT_AVAILABLE", reason: "PRIVATE" },
      ...(withHvi ? { hvi: { status: "AVAILABLE" } } : {}) } });
  const execution = (modelName: string, result: unknown, failed = false) => ({ analysisId: base.analysisId,
    status: failed ? "FAILED" : "COMPLETED", startedAt: AT, finishedAt: AT, failureCode: failed ? "INPUT_REJECTED" : null,
    modelName: failed ? null : modelName, modelVersion: failed ? null : "version-synthetic",
    preprocessingReference: "prep-synthetic", result: failed ? null : result });
  return publishUnifiedReport({ ...base, components: {
    ...(e022 ? { e022: execution("e022-combined", { target: "lvef_lte_45", score: 0.0634 }) } : {}),
    ...(withHvi ? { hvi: execution("hvi-combined", { target: "lvwt_gte_13_flag", score: 0.0457 }, hviFailed) } : {}),
  } });
}

describe("HVI en el informe integrado", () => {
  it("muestra la puntuación como posible hipertrofia (pared ≥ 13 mm) en su flecha, con la aclaración de sin calibrar y sin diagnóstico", () => {
    const { container } = render(<UnifiedReport report={publication()} />);
    const section = screen.getByRole("region", { name: REGION });
    expect(within(section).getByRole("meter", { name: `${HVI_TITLE}: 4,6 %` })).toBeTruthy();
    expect(within(section).getByText(/Puntuación de investigación, sin calibrar ni validar clínicamente: no es una probabilidad ni un diagnóstico/)).toBeTruthy();
    expect(within(section).getByText("HVI completa los datos ausentes, salvo el sexo: sin sexo no se calcula la puntuación.")).toBeTruthy();
    expect(within(section).getByText(/HVI · hvi-combined · versión version-synthetic/)).toBeTruthy();
    expect(within(section).getByText("Puntuación: 0,0457")).toBeTruthy();
    expect(section.textContent).not.toMatch(/umbral|alerta|diagnóstico de hipertrofia/);
    expect(container.textContent).not.toMatch(/PRIVATE/);
    expect(screen.getByText("HVI: completado")).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Grosor de la pared ventricular" })).toBeNull();
  });

  it("se distingue de E022 y no los combina: dos flechas con su valor y SHD no disponible", () => {
    render(<UnifiedReport report={publication({ e022: true })} />);
    const section = screen.getByRole("region", { name: REGION });
    expect(within(section).getByRole("meter", { name: `${E022_TITLE}: 6,3 %` })).toBeTruthy();
    expect(within(section).getByRole("meter", { name: `${HVI_TITLE}: 4,6 %` })).toBeTruthy();
    expect(within(section).getAllByRole("meter")).toHaveLength(2);
    expect(within(section).getByText("No disponible")).toBeTruthy();
    expect(within(section).getByText(/no se combinan/)).toBeTruthy();
    expect(screen.getByText("Informe parcial")).toBeTruthy();
  });

  it("si HVI falló su flecha queda no disponible, sin valor, y avisa el motivo, con el informe parcial", () => {
    render(<UnifiedReport report={publication({ e022: true, hviFailed: true })} />);
    const section = screen.getByRole("region", { name: REGION });
    expect(within(section).queryByRole("meter", { name: new RegExp(HVI_TITLE.replace(/[()≥]/g, ".")) })).toBeNull();
    expect(within(section).getAllByText("No disponible")).toHaveLength(2);
    expect(section.textContent).not.toContain("0,0457");
    expect(screen.getByText(/HVI: falló/)).toBeTruthy();
    expect(screen.getByText("Informe parcial")).toBeTruthy();
  });

  it("un informe sin HVI se ve como antes", () => {
    render(<UnifiedReport report={publication({ e022: true, withHvi: false })} />);
    const section = screen.getByRole("region", { name: REGION });
    expect(within(section).getByRole("meter", { name: `${E022_TITLE}: 6,3 %` })).toBeTruthy();
    expect(within(section).queryByRole("meter", { name: /HVI/ })).toBeNull();
    expect(screen.queryByText(/HVI: /)).toBeNull();
  });

  it("HVI no disponible figura en las notas de cobertura y no se simula", () => {
    const base = createUnifiedReport({ analysisId: "a", studyId: "s", requestedByUserId: "u", requestedAt: AT,
      capabilities: { echonext: { status: "NOT_AVAILABLE", reason: "X" }, e022: { status: "AVAILABLE" }, hvi: { status: "NOT_AVAILABLE", reason: "HVI_NOT_CONFIGURED" } } });
    const report = publishUnifiedReport({ ...base, components: { e022: { analysisId: "a", status: "COMPLETED", startedAt: AT, finishedAt: AT, failureCode: null,
      modelName: "e022-combined", modelVersion: "v", preprocessingReference: "p", result: { target: "lvef_lte_45", score: 0.5 } } } });
    render(<UnifiedReport report={report} />);
    expect(screen.getByText(/HVI no disponible \(NOT_AVAILABLE\)/)).toBeTruthy();
    const section = screen.getByRole("region", { name: REGION });
    expect(within(section).queryByRole("meter", { name: /HVI/ })).toBeNull();
    expect(within(section).getAllByText("No disponible")).toHaveLength(2);
  });
});
