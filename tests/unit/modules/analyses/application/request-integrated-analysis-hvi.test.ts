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

const NOW = new Date("2026-12-15T10:00:00.000Z");
const studyId = "study-hvi";
const unavailable = (reason: string) => ({ status: "NOT_AVAILABLE", reason }) as const;
const available = (reference: string) => ({ status: "AVAILABLE", preprocessingReference: reference }) as const;
const all: RawEcgCapabilities = { echonext: available("mini-prep"), e022: available("e022-prep"), shd: available("shd-prep"), hvi: available("hvi-prep") };
const hviOnly: RawEcgCapabilities = { echonext: unavailable("PDF_PREPROCESSING_NOT_VERIFIED"), e022: unavailable("E022_NOT_CONFIGURED"), hvi: available("hvi-prep") };
const results = {
  echonext: sampleProbabilities(),
  e022: { target: "lvef_lte_45", score: 0.5 },
  shd: { target: "shd_moderate_or_greater", score: 0.17, missingFields: [], protocolSha256: "a".repeat(64) },
  hvi: { target: "lvwt_gte_13_flag", score: 0.36 },
};
const prefix = { echonext: "mini", e022: "e022", shd: "shd", hvi: "hvi" } as const;
const reply = (component: keyof typeof results) => ({ component, modelName: `${component}-synthetic`, modelVersion: "v1",
  preprocessingReference: `${prefix[component]}-prep`, result: results[component] });

async function run(capabilities: RawEcgCapabilities, fail?: ModelInferenceError) {
  const extraction = await createFakePdfExtraction().extract({ bytes: new TextEncoder().encode("%PDF-synthetic"), signal: new AbortController().signal });
  const predict = vi.fn(async ({ component }: { component: keyof typeof results }) => {
    if (fail && component === "hvi") throw fail;
    return reply(component) as unknown;
  });
  const request = createRequestIntegratedAnalysis({
    analyses: repository,
    studySource: { authorize: async () => ({ status: "ALLOWED", studyId, patientId: "patient" }), readExtraction: async () => ({ status: "READY", extraction }) },
    rawEcgInference: { getCapabilities: () => capabilities, predict },
    now: () => NOW,
    generateId: () => "analysis-hvi",
  });
  const result = await request({ actor: patient, studyId, capability: "ECG_UNIFIED_V1" });
  await result.run();
  const entry = await repository.findIntegratedById({ tenantId: patient.tenantId, studyId, analysisId: "analysis-hvi" });
  return { predict, entry, publication: publishUnifiedReport(entry?.integratedResult) };
}

beforeEach(() => { store.row = null; });

describe("pedido integrado con HVI", () => {
  it("ejecuta los cuatro componentes y los publica por separado", async () => {
    const { predict, entry, publication } = await run(all);
    expect(predict).toHaveBeenCalledTimes(4);
    expect(publication.coverage).toBe("COMPLETE");
    expect(entry).toMatchObject({ status: "COMPLETED" });
    expect(entry?.integratedResult.components.hvi?.result).toEqual(results.hvi);
    expect(entry?.integratedResult.components.e022?.result).toEqual(results.e022);
  });

  it("funciona con HVI como único modelo disponible", async () => {
    const { predict, publication } = await run(hviOnly);
    expect(predict).toHaveBeenCalledTimes(1);
    expect(publication).toMatchObject({ coverage: "PARTIAL", contributions: [{ component: "hvi" }],
      capabilities: { e022: { status: "NOT_AVAILABLE" }, hvi: { status: "AVAILABLE" } } });
  });

  it.each(["INPUT_REJECTED", "MODEL_UNAVAILABLE", "TIMEOUT"] as const)("una falla %s de HVI deja informe parcial y los demás se publican", async (code) => {
    const { entry, publication } = await run(all, new ModelInferenceError(code));
    expect(publication).toMatchObject({ coverage: "PARTIAL", components: { hvi: { status: "FAILED", failureCode: code }, e022: { status: "COMPLETED" } } });
    expect(entry?.integratedResult.components.hvi).toMatchObject({ result: null, modelName: null, modelVersion: null });
  });

  it("HVI no configurado figura NOT_AVAILABLE y no se simula", async () => {
    const { predict, entry } = await run({ ...all, hvi: unavailable("HVI_NOT_CONFIGURED") });
    expect(predict).toHaveBeenCalledTimes(3);
    expect(entry?.integratedResult.capabilities.hvi).toEqual({ status: "NOT_AVAILABLE", reason: "HVI_NOT_CONFIGURED" });
    expect(entry?.integratedResult.components).not.toHaveProperty("hvi");
  });

  it("sin ningún modelo disponible rechaza el pedido", async () => {
    await expect(run({ ...hviOnly, hvi: unavailable("HVI_NOT_CONFIGURED") })).rejects.toMatchObject({ code: "MODEL_UNAVAILABLE" });
    expect(store.row).toBeNull();
  });
});
