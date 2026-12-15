// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { RawEcgCapabilities } from "@/modules/analyses/application/ports/out/raw-ecg-inference";
import { createRequestIntegratedAnalysis } from "@/modules/analyses/application/use-cases/request-integrated-analysis";
import { ModelInferenceError } from "@/modules/analyses/domain/analysis-errors";
import { publishUnifiedReport } from "@/modules/analyses/domain/unified-report";
import { prismaAnalysisRepository as repository } from "@/modules/analyses/infrastructure/repositories/prisma-analysis-repository";
import { createFakePdfExtraction } from "@/modules/studies/infrastructure/adapters/fake-pdf-extraction";
import { patient, sampleProbabilities } from "../../../../support/analysis-fixtures";

// Doble CRUD/CAS mínimo de una sola fila: las transiciones se ejecutan en el repositorio real.
const store = vi.hoisted(() => ({ row: null as Record<string, unknown> | null }));
vi.mock("@/infrastructure/database/prisma-client", () => {
  type Where = { revision?: number; status?: string | { in: string[] } };
  const matches = (where: Where) => store.row !== null
    && (where.revision === undefined || store.row.revision === where.revision)
    && (where.status === undefined || (typeof where.status === "string" ? store.row.status === where.status : where.status.in.includes(String(store.row.status))));
  return { prismaClient: { analysis: {
    create: async ({ data }: { data: Record<string, unknown> }) => {
      store.row = { modelName: null, modelVersion: null, probabilities: null, failureCode: null, startedAt: null, finishedAt: null,
        requestedBy: { fullName: "Synthetic" }, study: { patient: { userId: data.requestedByUserId } }, ...data };
      return structuredClone(store.row);
    },
    findFirst: async ({ where }: { where: Where }) => (matches(where) ? structuredClone(store.row) : null),
    findMany: async ({ where }: { where: Where }) => (matches(where) ? [structuredClone(store.row)] : []),
    updateMany: async ({ where, data }: { where: Where; data: Record<string, unknown> }) => {
      if (!store.row || !matches(where)) return { count: 0 };
      Object.assign(store.row, data, { revision: Number(store.row.revision) + 1 });
      return { count: 1 };
    },
  } } };
});

const NOW = new Date("2026-11-29T10:00:00.000Z");
const studyId = "study-shd";
const unavailable = (reason: string) => ({ status: "NOT_AVAILABLE", reason }) as const;
const available = (reference: string) => ({ status: "AVAILABLE", preprocessingReference: reference }) as const;
const all: RawEcgCapabilities = { echonext: available("mini-prep"), e022: available("e022-prep"), shd: available("shd-prep") };
const shdOnly: RawEcgCapabilities = { echonext: unavailable("PDF_PREPROCESSING_NOT_VERIFIED"), e022: unavailable("E022_NOT_CONFIGURED"), shd: available("shd-prep") };
const results = {
  echonext: sampleProbabilities(),
  e022: { target: "lvef_lte_45", score: 0.5 },
  shd: { target: "shd_moderate_or_greater", score: 0.17, missingFields: [], protocolSha256: "a".repeat(64) },
};
const prefix = { echonext: "mini", e022: "e022", shd: "shd" } as const;
const reply = (component: keyof typeof results) => ({ component, modelName: `${component}-synthetic`, modelVersion: "v1",
  preprocessingReference: `${prefix[component]}-prep`, result: results[component] });

async function run(capabilities: RawEcgCapabilities, fail?: ModelInferenceError) {
  const extraction = await createFakePdfExtraction().extract({ bytes: new TextEncoder().encode("%PDF-synthetic"), signal: new AbortController().signal });
  const predict = vi.fn(async ({ component: requested }: { component: string }) => {
    const component = requested as keyof typeof results;
    if (fail && component === "shd") throw fail;
    return reply(component) as unknown;
  });
  const request = createRequestIntegratedAnalysis({
    analyses: repository,
    studySource: { authorize: async () => ({ status: "ALLOWED", studyId, patientId: "patient" }), readExtraction: async () => ({ status: "READY", extraction }) },
    rawEcgInference: { getCapabilities: () => capabilities, predict },
    now: () => NOW,
    generateId: () => "analysis-shd",
  });
  const result = await request({ actor: patient, studyId, capability: "ECG_UNIFIED_V1" });
  await result.run();
  const entry = await repository.findIntegratedById({ tenantId: patient.tenantId, studyId, analysisId: "analysis-shd" });
  return { predict, entry, publication: publishUnifiedReport(entry?.integratedResult) };
}

beforeEach(() => { store.row = null; });

describe("pedido integrado con SHD", () => {
  it("ejecuta los tres componentes en paralelo sin perder resultados", async () => {
    const { predict, entry, publication } = await run(all);
    expect(predict).toHaveBeenCalledTimes(3);
    expect(publication.coverage).toBe("COMPLETE");
    expect(entry).toMatchObject({ status: "COMPLETED", revision: 7 });
    expect(entry?.integratedResult.components.shd?.result).toEqual(results.shd);
  });

  it("funciona con SHD como único modelo disponible", async () => {
    const { predict, publication } = await run(shdOnly);
    expect(predict).toHaveBeenCalledTimes(1);
    expect(publication).toMatchObject({ coverage: "PARTIAL", contributions: [{ component: "shd" }],
      capabilities: { e022: { status: "NOT_AVAILABLE" }, shd: { status: "AVAILABLE" } } });
  });

  it.each(["INPUT_REJECTED", "MODEL_UNAVAILABLE", "TIMEOUT"] as const)("una falla %s de SHD deja informe parcial sin puntaje", async (code) => {
    const { entry, publication } = await run(all, new ModelInferenceError(code));
    expect(publication).toMatchObject({ coverage: "PARTIAL", components: { shd: { status: "FAILED", failureCode: code } } });
    expect(entry?.integratedResult.components.shd).toMatchObject({ result: null, modelName: null, modelVersion: null });
  });

  it("sin ningún modelo disponible rechaza el pedido", async () => {
    await expect(run({ ...shdOnly, shd: unavailable("SHD_NOT_CONFIGURED") })).rejects.toMatchObject({ code: "MODEL_UNAVAILABLE" });
    expect(store.row).toBeNull();
  });
});
