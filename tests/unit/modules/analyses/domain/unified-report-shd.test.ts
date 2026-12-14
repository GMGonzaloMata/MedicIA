import { describe, expect, it } from "vitest";

import { createUnifiedReport, InvalidUnifiedReportError, parseUnifiedReport, publishUnifiedReport } from "@/modules/analyses/domain/unified-report";

const AT = "2026-11-29T10:00:00.000Z";
const AVAILABLE = { status: "AVAILABLE" };
const MISSING = { status: "NOT_AVAILABLE", reason: "SHD_NOT_CONFIGURED" };
const RESULT = { target: "shd_moderate_or_greater", score: 0.25, missingFields: ["sex"], protocolSha256: "a".repeat(64) };

function request(shd: unknown = AVAILABLE, e022: unknown = AVAILABLE) {
  return { analysisId: "request-1", studyId: "study-1", requestedByUserId: "requester-1", requestedAt: AT,
    capabilities: { echonext: MISSING, e022, shd } };
}
function execution(result: unknown, failed = false) {
  return { analysisId: "request-1", status: failed ? "FAILED" : "COMPLETED", startedAt: AT, finishedAt: AT,
    failureCode: failed ? "INPUT_REJECTED" : null, modelName: failed ? null : "synthetic", modelVersion: failed ? null : "v1",
    preprocessingReference: "prep", result: failed ? null : result };
}
const e022 = () => execution({ target: "lvef_lte_45", score: 0.5 });
function completed(result: unknown = RESULT) {
  return { ...createUnifiedReport(request()), components: { e022: e022(), shd: execution(result) } };
}

describe("componente SHD del informe integrado", () => {
  it("crea la ejecución pendiente solo si SHD está disponible", () => {
    expect(createUnifiedReport(request()).components.shd).toMatchObject({ status: "PENDING", result: null });
    expect(createUnifiedReport(request(MISSING)).components).not.toHaveProperty("shd");
  });

  it("admite solo SHD disponible", () => {
    const report = createUnifiedReport(request(AVAILABLE, MISSING));
    expect(Object.keys(report.components)).toEqual(["shd"]);
    const publication = publishUnifiedReport({ ...report, components: { shd: execution(RESULT) } });
    expect(publication.coverage).toBe("PARTIAL");
    expect(publication).toMatchObject({ contributions: [{ component: "shd", execution: { result: RESULT } }] });
  });

  it("un documento anterior sin SHD sigue siendo válido", () => {
    const previous = createUnifiedReport({ ...request(), capabilities: { echonext: MISSING, e022: AVAILABLE } });
    expect(previous.capabilities).not.toHaveProperty("shd");
    expect(previous.components).not.toHaveProperty("shd");
    expect(publishUnifiedReport({ ...previous, components: { e022: e022() } }).coverage).toBe("PARTIAL");
  });

  it("es COMPLETE solo si aportan todos los modelos declarados", () => {
    const report = createUnifiedReport(request());
    expect(publishUnifiedReport({ ...report, components: { e022: e022(), shd: execution(RESULT) } }).coverage).toBe("PARTIAL");
    expect(publishUnifiedReport({ ...report, components: { e022: e022(), shd: execution(null, true) } }))
      .toMatchObject({ coverage: "PARTIAL", contributions: [{ component: "e022" }] });
    expect(publishUnifiedReport({ ...report, components: { e022: e022(), shd: report.components.shd } }).coverage).toBe("WAITING");
  });

  it.each([0, 1])("admite el puntaje límite %s y la lista de faltantes vacía", (score) => {
    expect(() => parseUnifiedReport(completed({ ...RESULT, score, missingFields: [] }))).not.toThrow();
  });

  it.each([
    { ...RESULT, target: "lvef_lte_45" }, { ...RESULT, score: -0.01 }, { ...RESULT, score: 1.01 }, { ...RESULT, score: NaN },
    { ...RESULT, missingFields: ["atrial_rate"] }, { ...RESULT, missingFields: ["sex", "sex"] },
    { ...RESULT, protocolSha256: "abc" }, { ...RESULT, alert: false }, { target: RESULT.target, score: 0.2 },
  ])("rechaza un resultado inválido %#", (result) => {
    expect(() => parseUnifiedReport(completed(result))).toThrow(InvalidUnifiedReportError);
  });

  it("rechaza una ejecución SHD sin capacidad declarada", () => {
    const report = createUnifiedReport(request(MISSING));
    expect(() => parseUnifiedReport({ ...report, components: { ...report.components, shd: execution(RESULT) } }))
      .toThrow(InvalidUnifiedReportError);
  });
});
