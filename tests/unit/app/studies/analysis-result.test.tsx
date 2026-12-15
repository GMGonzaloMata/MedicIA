import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { AnalysisHistory } from "@/app/(dashboard)/_studies/_components/analysis/analysis-history";
import { AnalysisResult } from "@/app/(dashboard)/_studies/_components/analysis/analysis-result";
import {
  ANALYSIS_FAILURE_MESSAGES,
  ANALYSIS_MESSAGES,
  formatPercent,
} from "@/app/(dashboard)/_studies/_lib/analysis-messages";
import { COMPOSITE_DESCRIPTION, findingLabel, heartLabel } from "@/app/(dashboard)/_studies/_lib/findings-labels";
import type { AnalysisResult as AnalysisResultView, AnalysisSummary } from "@/modules/analyses/domain/analysis";
import { FINDING_KEYS, orderProbabilities } from "@/modules/analyses/domain/findings";

import { sampleProbabilities } from "../../../support/analysis-fixtures";

const SHD_VALUE = 0.617;
const LVWT_VALUE = 0.1;

const RESULT: AnalysisResultView = {
  id: "a1",
  status: "COMPLETED",
  failureCode: null,
  requestedAt: new Date("2026-11-11T13:00:00Z"),
  finishedAt: new Date("2026-11-11T13:00:03Z"),
  requestedBy: { kind: "DOCTOR", fullName: "Dra. Pérez" },
  modelName: "echonext-mini-fake",
  modelVersion: "0.0.0-fake",
  probabilities: orderProbabilities({
    ...sampleProbabilities(),
    ...Object.fromEntries([
      ["lvef_lte_45", 0.234],
      ["lvwt_gte_13", LVWT_VALUE],
      ["shd", SHD_VALUE],
    ]),
  }),
};

const RESULT_WITH_HIDDEN: AnalysisResultView = {
  ...RESULT,
  probabilities: orderProbabilities({
    ...sampleProbabilities(),
    ...Object.fromEntries([
      ["lvef_lte_45", 0.234],
      ["lvwt_gte_13", LVWT_VALUE],
      ["aortic_stenosis", 0.876],
      ["shd", SHD_VALUE],
    ]),
  }),
};

describe("resultado del análisis", () => {
  it("muestra las tres variables, cada una escrita y con barra, y explica qué abarca el compuesto", () => {
    const { container } = render(<AnalysisResult result={RESULT} />);

    expect(container.textContent).toContain(heartLabel("shd"));
    expect(container.textContent).toContain(formatPercent(SHD_VALUE));
    expect(container.textContent).toContain(`${heartLabel("lvef_lte_45")}${formatPercent(0.234)}`);
    expect(container.textContent).toContain(`${heartLabel("lvwt_gte_13")}${formatPercent(LVWT_VALUE)}`);
    expect(container.textContent).toContain(COMPOSITE_DESCRIPTION);
    expect(formatPercent(0.5)).toBe("50,0 %");
  });

  it("no muestra los otros nueve hallazgos ni sus valores", () => {
    const { container } = render(<AnalysisResult result={RESULT_WITH_HIDDEN} />);

    for (const key of FINDING_KEYS.filter((item) => !["shd", "lvef_lte_45", "lvwt_gte_13"].includes(item))) {
      expect(container.textContent, key).not.toContain(findingLabel(key));
    }
    // El valor distintivo de un hallazgo no mostrado no aparece en el HTML.
    expect(container.innerHTML).not.toContain("87,6");
    expect(container.innerHTML).not.toContain("87.6");
  });

  it("si falta una de las tres variables, esa flecha queda «No disponible» y no se inventa un valor", () => {
    const partial: AnalysisResultView = {
      ...RESULT,
      probabilities: RESULT.probabilities.filter((item) => item.key !== "lvef_lte_45"),
    };
    const { container } = render(<AnalysisResult result={partial} />);

    expect(screen.getAllByRole("meter")).toHaveLength(2);
    expect(container.textContent).toContain(`${heartLabel("lvef_lte_45")}No disponible`);
  });

  it("muestra los tres en el mismo orden fijo sin importar los valores", () => {
    render(<AnalysisResult result={RESULT} />);

    expect(screen.getAllByRole("meter").map((meter) => meter.getAttribute("aria-label"))).toEqual([
      `${heartLabel("shd")}: 61,7 %`,
      `${heartLabel("lvef_lte_45")}: 23,4 %`,
      `${heartLabel("lvwt_gte_13")}: ${formatPercent(LVWT_VALUE)}`,
    ]);
  });

  it("la barra es un medidor accesible con su valor", () => {
    render(<AnalysisResult result={RESULT} />);

    const meters = screen.getAllByRole("meter");

    expect(meters).toHaveLength(3);
    expect(meters[0]?.getAttribute("aria-valuemin")).toBe("0");
    expect(meters[0]?.getAttribute("aria-valuemax")).toBe("100");
    expect(meters[0]?.getAttribute("aria-valuenow")).toBe("61.7");
    expect(meters[0]?.getAttribute("aria-label")).toBe(`${heartLabel("shd")}: 61,7 %`);
    expect((meters[0]?.firstElementChild as HTMLElement).style.width).toBe("61.7%");
  });

  it("incluye la advertencia permanente y no repite el modelo, la versión ni quién lo pidió", () => {
    const { container } = render(<AnalysisResult result={RESULT} />);

    expect(screen.getByText(ANALYSIS_MESSAGES.disclaimer)).toBeTruthy();
    expect(screen.getByRole("heading", { name: ANALYSIS_MESSAGES.resultTitle })).toBeTruthy();
    expect(container.textContent).not.toContain("echonext-mini-fake");
    expect(container.textContent).not.toContain("0.0.0-fake");
    expect(container.textContent).not.toContain("Dra. Pérez");
    expect(container.querySelector("dl")).toBeNull();
  });

  it("no usa umbrales ni lenguaje de diagnóstico", () => {
    const { container } = render(<AnalysisResult result={RESULT} />);
    const text = (container.textContent ?? "").toLowerCase();

    expect(text).not.toMatch(
      /positivo|negativo|normal|anormal|presenta|padece|tiene la enfermedad|riesgo alto|riesgo bajo/,
    );
    expect(container.innerHTML).not.toMatch(/bg-(red|green|yellow|orange)|text-(red|green)|#[0-9a-f]{3,6}/i);
  });
});

function summary(overrides: Partial<AnalysisSummary>): AnalysisSummary {
  return {
    id: "a1",
    status: "COMPLETED",
    failureCode: null,
    requestedAt: new Date("2026-11-11T13:00:00Z"),
    finishedAt: new Date("2026-11-11T13:00:03Z"),
    requestedBy: { kind: "PATIENT" },
    modelName: "m",
    modelVersion: "1",
    ...overrides,
  };
}

describe("historial de análisis", () => {
  const items = [
    summary({ id: "a3", status: "PENDING", finishedAt: null, requestedAt: new Date("2026-11-11T15:00:00Z") }),
    summary({
      id: "a2",
      status: "FAILED",
      failureCode: "MODEL_UNAVAILABLE",
      requestedAt: new Date("2026-11-11T14:00:00Z"),
      requestedBy: { kind: "DOCTOR", fullName: "Dra. Pérez" },
    }),
    summary({ id: "a1" }),
  ];

  it("lista del más reciente al más antiguo con el estado en texto y quién lo pidió", () => {
    render(<AnalysisHistory studyId="study-1" items={items} selectedId="a1" />);

    const rows = within(screen.getByRole("list")).getAllByRole("listitem");

    expect(rows).toHaveLength(3);
    expect(rows[0]?.textContent).toContain("En curso");
    expect(rows[1]?.textContent).toContain("Fallido");
    expect(rows[1]?.textContent).toContain("Dra. Pérez");
    expect(rows[1]?.textContent).toContain(ANALYSIS_FAILURE_MESSAGES.MODEL_UNAVAILABLE);
    expect(rows[2]?.textContent).toContain("Completado");
    expect(rows[2]?.textContent).toContain(ANALYSIS_MESSAGES.requestedByPatient);
  });

  it("solo los completados tienen vínculo, con nombre accesible, y el mostrado lleva aria-current", () => {
    render(<AnalysisHistory studyId="study-1" items={items} selectedId="a1" />);

    const links = screen.getAllByRole("link");
    const rows = screen.getAllByRole("listitem");

    expect(links).toHaveLength(1);
    expect(links[0]?.getAttribute("href")).toBe("/studies/study-1?analysisId=a1#analisis");
    expect(links[0]?.getAttribute("aria-label")).toMatch(/^Ver resultado del análisis del /);
    expect(rows[2]?.getAttribute("aria-current")).toBe("true");
    expect(rows[0]?.getAttribute("aria-current")).toBeNull();
  });
});
