import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { UnifiedReport } from "@/app/(dashboard)/_studies/_components/analysis/unified-report";
import { createUnifiedReport, publishUnifiedReport } from "@/modules/analyses/domain/unified-report";
import { sampleProbabilities } from "../../../support/analysis-fixtures";

const AT = "2026-11-29T12:00:00.000Z";
const SHD_TITLE = "Puntuación de investigación de posible cardiopatía estructural moderada o mayor";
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
  it("muestra el porcentaje con corazón y barra, la procedencia y los datos no utilizados, sin alerta ni umbral", () => {
    const { container } = render(<UnifiedReport report={publication()} />);
    const section = screen.getByRole("region", { name: "Resultado del análisis" });
    const group = within(section).getByRole("group", { name: SHD_TITLE });
    expect(within(group).getByText("17,2 %")).toBeTruthy();
    expect(within(group).getByRole("meter", { name: `${SHD_TITLE}: 17,2 %` }).getAttribute("aria-valuenow")).toBe("17.2");
    expect(within(section).getByText(/no es la probabilidad de tener la enfermedad.*no un diagnóstico/)).toBeTruthy();
    expect(within(group).getByText(/shd-fusion/).closest("details")).toBeTruthy();
    expect(screen.getByText(/Pedido analysis-visible/).closest("details")).toBeTruthy();
    expect(screen.getByText("Informe parcial").closest("details")).toBeNull();
    expect(within(group).getByText(/shd-fusion · versión version-synthetic/)).toBeTruthy();
    expect(within(group).getByText("Datos no utilizados (ausentes o fuera de rango): edad, sexo. El modelo los completa internamente.")).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Función ventricular" })).toBeNull();
    expect(screen.getByText(/EchoNext-Mini no disponible/)).toBeTruthy();
    expect(container.textContent).not.toMatch(/PRIVATE|umbral|alerta|diagnóstico confirmado/i);
    expect(screen.queryByText(/no se combinan/)).toBeNull();
  });

  it("sin faltantes no menciona datos no utilizados", () => {
    render(<UnifiedReport report={publication({ missing: [] })} />);
    expect(screen.queryByText(/Datos no utilizados/)).toBeNull();
  });

  it("pone SHD y el compuesto de EchoNext-Mini al mismo nivel y lo saca de la otra lista", () => {
    render(<UnifiedReport report={publication({ mini: true })} />);
    const section = screen.getByRole("region", { name: "Resultado del análisis" });
    expect(within(section).getByRole("group", { name: SHD_TITLE })).toBeTruthy();
    expect(within(section).getByRole("group", { name: MINI_TITLE })).toBeTruthy();
    expect(screen.getAllByRole("listitem")).toHaveLength(10);
    expect(within(section).getAllByRole("meter")).toHaveLength(2);
    expect(within(section).getByText(/no se combinan/)).toBeTruthy();
    const ids = [...section.querySelectorAll("[id]")].map((element) => element.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("una falla de SHD se informa sin puntaje", () => {
    const { container } = render(<UnifiedReport report={publication({ mini: true, failed: true })} />);
    expect(screen.getByText(/SHD: falló/)).toBeTruthy();
    expect(screen.queryByRole("group", { name: SHD_TITLE })).toBeNull();
    expect(container.textContent).not.toContain("17,2 %");
  });
});
