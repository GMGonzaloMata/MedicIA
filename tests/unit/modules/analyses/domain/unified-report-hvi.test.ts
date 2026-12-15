import { describe, expect, it } from "vitest";

import { createUnifiedReport, InvalidUnifiedReportError, parseUnifiedReport, publishUnifiedReport } from "@/modules/analyses/domain/unified-report";

const AT = "2026-12-15T10:00:00.000Z";
const AVAILABLE = { status: "AVAILABLE" };
const MISSING = { status: "NOT_AVAILABLE", reason: "HVI_NOT_CONFIGURED" };
const RESULT = { target: "lvwt_gte_13_flag", score: 0.25 };

function request(hvi: unknown = AVAILABLE, e022: unknown = AVAILABLE) {
  return { analysisId: "request-1", studyId: "study-1", requestedByUserId: "requester-1", requestedAt: AT,
    capabilities: { echonext: MISSING, e022, hvi } };
}
function execution(result: unknown, failed = false) {
  return { analysisId: "request-1", status: failed ? "FAILED" : "COMPLETED", startedAt: AT, finishedAt: AT,
    failureCode: failed ? "INPUT_REJECTED" : null, modelName: failed ? null : "synthetic", modelVersion: failed ? null : "v1",
    preprocessingReference: "prep", result: failed ? null : result };
}
const e022 = () => execution({ target: "lvef_lte_45", score: 0.5 });
function completed(result: unknown = RESULT) {
  return { ...createUnifiedReport(request()), components: { e022: e022(), hvi: execution(result) } };
}

describe("componente HVI del informe integrado", () => {
  it("crea la ejecución pendiente solo si HVI está disponible", () => {
    expect(createUnifiedReport(request()).components.hvi).toMatchObject({ status: "PENDING", result: null });
    expect(createUnifiedReport(request(MISSING)).components).not.toHaveProperty("hvi");
  });

  it("admite solo HVI disponible y no lo combina con otros", () => {
    const report = createUnifiedReport(request(AVAILABLE, MISSING));
    expect(Object.keys(report.components)).toEqual(["hvi"]);
    const publication = publishUnifiedReport({ ...report, components: { hvi: execution(RESULT) } });
    expect(publication.coverage).toBe("PARTIAL");
    expect(publication).toMatchObject({ contributions: [{ component: "hvi", execution: { result: RESULT } }] });
  });

  it("un documento anterior sin HVI sigue siendo válido y se publica igual", () => {
    const previous = createUnifiedReport({ ...request(), capabilities: { echonext: MISSING, e022: AVAILABLE } });
    expect(previous.capabilities).not.toHaveProperty("hvi");
    expect(previous.components).not.toHaveProperty("hvi");
    expect(publishUnifiedReport({ ...previous, components: { e022: e022() } }).coverage).toBe("PARTIAL");
  });

  it("es COMPLETE solo si aportan todos los modelos declarados", () => {
    const report = createUnifiedReport(request());
    expect(publishUnifiedReport({ ...report, components: { e022: e022(), hvi: execution(RESULT) } }).coverage).toBe("PARTIAL");
    expect(publishUnifiedReport({ ...report, components: { e022: e022(), hvi: execution(null, true) } }))
      .toMatchObject({ coverage: "PARTIAL", contributions: [{ component: "e022" }] });
    expect(publishUnifiedReport({ ...report, components: { e022: e022(), hvi: report.components.hvi } }).coverage).toBe("WAITING");
  });

  it.each([0, 1])("admite el puntaje límite %s", (score) => {
    expect(() => parseUnifiedReport(completed({ ...RESULT, score }))).not.toThrow();
  });

  it.each([
    { ...RESULT, target: "lvef_lte_45" }, { ...RESULT, score: -0.01 }, { ...RESULT, score: 1.01 }, { ...RESULT, score: NaN },
    { ...RESULT, alert: false }, { target: RESULT.target },
  ])("rechaza un resultado inválido %#", (result) => {
    expect(() => parseUnifiedReport(completed(result))).toThrow(InvalidUnifiedReportError);
  });

  it("rechaza una ejecución HVI sin capacidad declarada y una capacidad sin ejecución", () => {
    const report = createUnifiedReport(request(MISSING));
    expect(() => parseUnifiedReport({ ...report, components: { ...report.components, hvi: execution(RESULT) } }))
      .toThrow(InvalidUnifiedReportError);
    const available = createUnifiedReport(request());
    expect(() => parseUnifiedReport({ ...available, components: { e022: e022() } })).toThrow(InvalidUnifiedReportError);
  });
});
