import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { UnifiedReport } from "@/app/(dashboard)/_studies/_components/analysis/unified-report";
import { createUnifiedReport, publishUnifiedReport } from "@/modules/analyses/domain/unified-report";
import { sampleProbabilities } from "../../../support/analysis-fixtures";

const AT = "2026-11-29T12:00:00.000Z";
const SHD_TITLE = "Cardiopatía estructural moderada o mayor (SHD)";
const MINI_TITLE = "Probabilidad estimada de posible cardiopatía estructural";

function publication({ mini = false, missing = ["age_at_ecg", "sex"], failed = false } = {}) {
  const base = createUnifiedReport({ analysisId: "analysis-visible", studyId: "study-visible", requestedByUserId: "PRIVATE", requestedAt: AT,
    capabilities: { echonext: mini ? { status: "AVAILABLE" } : { status: "NOT_AVAILABLE", reason: "PRIVATE" },
      e022: { status: "NOT_AVAILABLE", reason: "PRIVATE" }, shd: { status: "AVAILABLE" } } });
  const execution = (modelName: string, result: unknown, isFailed = false) => ({ analysisId: base.analysisId,
    status: isFailed ? "FAILED" : "COMPLETED", startedAt: AT, finishedAt: AT, failureCode: isFailed ? "INPUT_REJECTED" : null,
    modelName: isFailed ? null : modelName, modelVersion: isFailed ? null : "version-synthetic",
    preprocessingReference: "prep-synthetic", result: isFailed ? null : result });
  return publishUnifiedReport({ ...base, components: {
    ...(mini ? { echonext: execution("EchoNext-Mini", sampleProbabilities()) } : {}),
    shd: execution("shd-fusion", { target: "shd_moderate_or_greater", score: 0.1716, missingFields: missing, protocolSha256: "a".repeat(64) }, failed),
  } });
}

describe("SHD en el informe unificado", () => {
  it("muestra el porcentaje de SHD en su flecha, con barra, la procedencia y los datos no utilizados, sin alerta ni umbral", () => {
    const { container } = render(<UnifiedReport report={publication()} />);
    const section = screen.getByRole("region", { name: "Resultado del análisis" });
    expect(within(section).getByText("17,2 %")).toBeTruthy();
    expect(within(section).getByRole("meter", { name: `${SHD_TITLE}: 17,2 %` }).getAttribute("aria-valuenow")).toBe("17.2");
    expect(within(section).getByText(/no es la probabilidad de tener la enfermedad.*no un diagnóstico/)).toBeTruthy();
    expect(within(section).getByText(/shd-fusion · versión version-synthetic/).closest("details")).toBeTruthy();
    expect(screen.queryByText(/Pedido analysis-visible|Detalles del pedido/)).toBeNull();
    expect(screen.getByText("Informe parcial").closest("details")).toBeNull();
    expect(within(section).getByText("Datos no utilizados por SHD (ausentes o fuera de rango): edad, sexo. El modelo los completa internamente.")).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Función ventricular" })).toBeNull();
    expect(within(section).getAllByText("No disponible")).toHaveLength(2);
    expect(container.textContent).not.toMatch(/PRIVATE|umbral|alerta|diagnóstico confirmado/i);
  });

  it("sin faltantes no menciona datos no utilizados", () => {
    render(<UnifiedReport report={publication({ missing: [] })} />);
    expect(screen.queryByText(/Datos no utilizados/)).toBeNull();
  });

  it("deja el compuesto de EchoNext-Mini aparte de la flecha de SHD y lo saca de la otra lista", () => {
    render(<UnifiedReport report={publication({ mini: true })} />);
    const own = screen.getByRole("region", { name: "Resultado del análisis" });
    expect(within(own).getByRole("meter", { name: `${SHD_TITLE}: 17,2 %` })).toBeTruthy();
    expect(screen.getByRole("group", { name: MINI_TITLE })).toBeTruthy();
    expect(within(screen.getByRole("region", { name: "Otros posibles hallazgos de EchoNext-Mini" })).getAllByRole("listitem")).toHaveLength(10);
    expect(within(own).getByText(/no se combinan/)).toBeTruthy();
    const ids = [...document.querySelectorAll("[id]")].map((element) => element.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("una falla de SHD se informa sin puntaje", () => {
    const { container } = render(<UnifiedReport report={publication({ mini: true, failed: true })} />);
    expect(screen.getByText(/SHD: falló/)).toBeTruthy();
    expect(screen.queryByRole("meter", { name: /\(SHD\)/ })).toBeNull();
    expect(container.textContent).not.toContain("17,2 %");
  });
});
