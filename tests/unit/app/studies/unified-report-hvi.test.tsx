import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { UnifiedReport } from "@/app/(dashboard)/_studies/_components/analysis/unified-report";
import { createUnifiedReport, publishUnifiedReport } from "@/modules/analyses/domain/unified-report";

const AT = "2026-12-15T12:00:00.000Z";
const HVI_TITLE = "Puntuación de investigación para posible hipertrofia (pared ≥ 13 mm)";
const E022_TITLE = "Puntuación de investigación para posible FEVI ≤45 %";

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
  it("muestra la puntuación como posible hipertrofia (pared ≥ 13 mm), sin porcentaje, medidor ni diagnóstico", () => {
    const { container } = render(<UnifiedReport report={publication()} />);
    const section = screen.getByRole("region", { name: "Grosor de la pared ventricular" });
    const group = within(section).getByRole("group", { name: HVI_TITLE });
    expect(within(group).getByText("0,0457")).toBeTruthy();
    expect(within(group).getByText(/HVI · hvi-combined · versión version-synthetic/)).toBeTruthy();
    expect(within(group).getByText(/exploratoria, sin calibrar y sin validación clínica/)).toBeTruthy();
    expect(within(group).getByText("El modelo completa los datos ausentes, salvo el sexo: sin sexo no se calcula la puntuación.")).toBeTruthy();
    expect(within(section).getByText(/No es un diagnóstico de hipertrofia ventricular ni una medida de masa indexada/)).toBeTruthy();
    expect(within(section).queryByRole("meter")).toBeNull();
    expect(section.textContent).not.toMatch(/%|umbral|alerta/);
    expect(container.textContent).not.toMatch(/PRIVATE/);
    expect(screen.getByText("HVI: completado")).toBeTruthy();
  });

  it("se distingue de E022 y no los combina", () => {
    render(<UnifiedReport report={publication({ e022: true })} />);
    const ventricular = screen.getByRole("region", { name: "Función ventricular" });
    const wall = screen.getByRole("region", { name: "Grosor de la pared ventricular" });
    expect(within(ventricular).getByRole("group", { name: E022_TITLE })).toBeTruthy();
    expect(within(ventricular).queryByRole("group", { name: HVI_TITLE })).toBeNull();
    expect(within(wall).queryByRole("group", { name: E022_TITLE })).toBeNull();
    expect(screen.getByText("Informe parcial")).toBeTruthy();
  });

  it("si HVI falló no muestra puntuación y avisa el motivo, con el informe parcial", () => {
    render(<UnifiedReport report={publication({ e022: true, hviFailed: true })} />);
    expect(screen.queryByRole("region", { name: "Grosor de la pared ventricular" })).toBeNull();
    expect(screen.getByText(/HVI: falló/)).toBeTruthy();
    expect(screen.getByText("Informe parcial")).toBeTruthy();
  });

  it("un informe sin HVI se ve como antes", () => {
    render(<UnifiedReport report={publication({ e022: true, withHvi: false })} />);
    expect(screen.queryByRole("region", { name: "Grosor de la pared ventricular" })).toBeNull();
    expect(screen.queryByText(/HVI/)).toBeNull();
  });

  it("HVI no disponible figura en las notas de cobertura y no se simula", () => {
    const base = createUnifiedReport({ analysisId: "a", studyId: "s", requestedByUserId: "u", requestedAt: AT,
      capabilities: { echonext: { status: "NOT_AVAILABLE", reason: "X" }, e022: { status: "AVAILABLE" }, hvi: { status: "NOT_AVAILABLE", reason: "HVI_NOT_CONFIGURED" } } });
    const report = publishUnifiedReport({ ...base, components: { e022: { analysisId: "a", status: "COMPLETED", startedAt: AT, finishedAt: AT, failureCode: null,
      modelName: "e022-combined", modelVersion: "v", preprocessingReference: "p", result: { target: "lvef_lte_45", score: 0.5 } } } });
    render(<UnifiedReport report={report} />);
    expect(screen.getByText(/HVI no disponible \(NOT_AVAILABLE\)/)).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Grosor de la pared ventricular" })).toBeNull();
  });
});
