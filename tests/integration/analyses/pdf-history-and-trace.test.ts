// Requiere la base local de pruebas: resetDatabase TRUNCA tablas.
// SQL real; PDF, almacenamiento, modelos y renderizador son sintéticos.
import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { RawEcgInference } from "@/modules/analyses/application/ports/out/raw-ecg-inference";
import { createListIntegratedAnalyses } from "@/modules/analyses/application/use-cases/list-integrated-analyses";
import { createRequestIntegratedAnalysis } from "@/modules/analyses/application/use-cases/request-integrated-analysis";
import { AnalysisNotFoundError } from "@/modules/analyses/domain/analysis-errors";
import { prismaAnalysisRepository as analyses } from "@/modules/analyses/infrastructure/repositories/prisma-analysis-repository";
import type { PdfTraceRenderer } from "@/modules/studies/application/ports/out/pdf-trace-renderer";
import { createAuthorizeStudy } from "@/modules/studies/application/use-cases/authorize-study";
import { createGetStudyTraceImage } from "@/modules/studies/application/use-cases/get-study-trace-image";
import { createReadStudyExtraction } from "@/modules/studies/application/use-cases/read-study-extraction";
import { createUploadPdfStudy } from "@/modules/studies/application/use-cases/upload-pdf-study";
import { createFakePdfExtraction } from "@/modules/studies/infrastructure/adapters/fake-pdf-extraction";
import { prismaPatientDirectory as directory } from "@/modules/studies/infrastructure/repositories/prisma-patient-directory";
import { prismaStudyRepository as studies } from "@/modules/studies/infrastructure/repositories/prisma-study-repository";

import { createAnalysisWorld } from "../../support/analysis-world";
import { resetDatabase } from "../../support/database";

beforeEach(resetDatabase);

const ORIGINAL = "%PDF-1.4\n% synthetic\n%%EOF";
const capabilities = {
  echonext: { status: "NOT_AVAILABLE", reason: "PDF_PREPROCESSING_NOT_VERIFIED" },
  e022: { status: "NOT_AVAILABLE", reason: "E022_NOT_CONFIGURED" },
  shd: { status: "AVAILABLE", preprocessingReference: "synthetic-shd-prep" },
} as const;

async function setup() {
  const world = await createAnalysisWorld();
  let time = new Date("2026-11-30T10:00:00.000Z");
  const authorize = createAuthorizeStudy({ studies, directory });
  const studySource = { authorize, readExtraction: createReadStudyExtraction({ studies, storage: world.storage, authorizeStudy: authorize }) };
  const predict = vi.fn<RawEcgInference["predict"]>(async () => ({
    component: "shd", modelName: "shd-synthetic", modelVersion: "synthetic-v1", preprocessingReference: "synthetic-shd-prep",
    result: { target: "shd_moderate_or_greater", score: 0.17, missingFields: [], protocolSha256: "a".repeat(64) },
  }));
  const request = createRequestIntegratedAnalysis({
    analyses, studySource, rawEcgInference: { getCapabilities: () => capabilities, predict }, now: () => time, generateId: randomUUID,
  });
  const upload = createUploadPdfStudy({ studies, directory, storage: world.storage, extraction: createFakePdfExtraction(), generateId: randomUUID });
  const pdf = await upload({
    actor: world.actors.p1, patientId: world.p1.id, type: "ECG", signal: new AbortController().signal,
    readBytes: async () => new TextEncoder().encode(ORIGINAL),
  });
  const render = vi.fn<PdfTraceRenderer["render"]>(async () => new Uint8Array([1, 2, 3]));
  const storageGet = vi.spyOn(world.storage, "get");
  return {
    ...world, studyId: pdf.studyId, render, storageGet,
    history: createListIntegratedAnalyses({ analyses, studySource, now: () => time }),
    trace: createGetStudyTraceImage({ studies, storage: world.storage, authorizeStudy: authorize, renderer: { render } }),
    request: () => request({ actor: world.actors.p1, studyId: pdf.studyId, capability: "ECG_UNIFIED_V1" }),
    advance: (ms: number) => { time = new Date(time.getTime() + ms); },
  };
}

describe("historial e imagen del trazado con SQL real", () => {
  it("lista del más reciente al más antiguo, con estado y sin resultados", async () => {
    const w = await setup();
    const first = await w.request();
    await first.run();
    w.advance(60_000);
    const second = await w.request();

    const items = await w.history({ actor: w.actors.doctor1, studyId: w.studyId });
    expect(items.map(({ id, state }) => [id, state])).toEqual([
      [second.analysis.analysisId, "IN_PROGRESS"],
      [first.analysis.analysisId, "PARTIAL"],
    ]);
    expect(items[0]?.requestedBy).toEqual({ kind: "PATIENT" });
    expect(JSON.stringify(items)).not.toMatch(/0\.17|score|shd/);
  });

  it("marca como fallido un pedido abandonado", async () => {
    const w = await setup();
    await w.request();
    w.advance(120_000);
    expect(await w.history({ actor: w.actors.p1, studyId: w.studyId })).toMatchObject([{ state: "FAILED" }]);
  });

  it("entrega la imagen al paciente y a su médico a partir del original guardado", async () => {
    const w = await setup();
    for (const actor of [w.actors.p1, w.actors.doctor1]) {
      expect(await w.trace({ actor, studyId: w.studyId })).toEqual({ status: "READY", png: new Uint8Array([1, 2, 3]) });
    }
    expect(new TextDecoder().decode(w.render.mock.calls[0]?.[0].bytes)).toBe(ORIGINAL);
  });

  it("rechaza a otro paciente y a un médico sin asignación de la misma clínica", async () => {
    const w = await setup();
    w.storageGet.mockClear();

    for (const actor of [w.actors.p2, w.actors.doctor2]) {
      await expect(w.history({ actor, studyId: w.studyId })).rejects.toBeInstanceOf(AnalysisNotFoundError);
      expect(await w.trace({ actor, studyId: w.studyId })).toEqual({ status: "NO_ACCESS" });
    }
    expect(w.storageGet).not.toHaveBeenCalled();
    expect(w.render).not.toHaveBeenCalled();
  });

  it("rechaza desde otra clínica sin leer el archivo, renderizar ni listar", async () => {
    const w = await setup();
    const pending = await w.request();
    await pending.run();
    w.storageGet.mockClear();

    await expect(w.history({ actor: w.actors.doctorB, studyId: w.studyId })).rejects.toBeInstanceOf(AnalysisNotFoundError);
    expect(await w.trace({ actor: w.actors.doctorB, studyId: w.studyId })).toEqual({ status: "NO_ACCESS" });
    expect(await analyses.listIntegratedByStudy({ tenantId: w.tenantB.id, studyId: w.studyId })).toEqual([]);
    expect(w.storageGet).not.toHaveBeenCalled();
    expect(w.render).not.toHaveBeenCalled();
  });

  it("sin imagen segura no entrega nada del original", async () => {
    const w = await setup();
    w.render.mockResolvedValueOnce(null);
    expect(await w.trace({ actor: w.actors.p1, studyId: w.studyId })).toEqual({ status: "UNAVAILABLE" });
  });
});
