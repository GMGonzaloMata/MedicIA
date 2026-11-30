// Requiere la base local de pruebas: resetDatabase TRUNCA tablas.
// SQL real; PDF, almacenamiento y modelos son sintéticos. No acredita el modelo ni validación clínica.
import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { RawEcgInference } from "@/modules/analyses/application/ports/out/raw-ecg-inference";
import { createGetIntegratedAnalysis } from "@/modules/analyses/application/use-cases/get-integrated-analysis";
import { createRequestIntegratedAnalysis } from "@/modules/analyses/application/use-cases/request-integrated-analysis";
import { AnalysisNotFoundError } from "@/modules/analyses/domain/analysis-errors";
import { createUnifiedReport, publishUnifiedReport } from "@/modules/analyses/domain/unified-report";
import { prismaAnalysisRepository as analyses } from "@/modules/analyses/infrastructure/repositories/prisma-analysis-repository";
import { createAuthorizeStudy } from "@/modules/studies/application/use-cases/authorize-study";
import { createReadStudyExtraction } from "@/modules/studies/application/use-cases/read-study-extraction";
import { createUploadPdfStudy } from "@/modules/studies/application/use-cases/upload-pdf-study";
import { createFakePdfExtraction } from "@/modules/studies/infrastructure/adapters/fake-pdf-extraction";
import { prismaPatientDirectory as directory } from "@/modules/studies/infrastructure/repositories/prisma-patient-directory";
import { prismaStudyRepository as studies } from "@/modules/studies/infrastructure/repositories/prisma-study-repository";

import { createAnalysisWorld } from "../../support/analysis-world";
import { resetDatabase } from "../../support/database";

beforeEach(resetDatabase);

const requestedAt = "2026-11-29T10:00:00.000Z";
const result = { target: "shd_moderate_or_greater", score: 0.17, missingFields: ["sex"], protocolSha256: "a".repeat(64) };
const capabilities = {
  echonext: { status: "NOT_AVAILABLE", reason: "PDF_PREPROCESSING_NOT_VERIFIED" },
  e022: { status: "NOT_AVAILABLE", reason: "E022_NOT_CONFIGURED" },
  shd: { status: "AVAILABLE", preprocessingReference: "synthetic-shd-prep" },
} as const;

async function setup() {
  const world = await createAnalysisWorld();
  let time = new Date(requestedAt);
  const authorize = createAuthorizeStudy({ studies, directory });
  const studySource = { authorize, readExtraction: createReadStudyExtraction({ studies, storage: world.storage, authorizeStudy: authorize }) };
  const predict = vi.fn<RawEcgInference["predict"]>(async () => ({
    component: "shd", modelName: "shd-synthetic", modelVersion: "synthetic-v1", preprocessingReference: "synthetic-shd-prep", result,
  }));
  const request = createRequestIntegratedAnalysis({
    analyses, studySource, rawEcgInference: { getCapabilities: () => capabilities, predict }, now: () => time, generateId: randomUUID,
  });
  const query = createGetIntegratedAnalysis({ analyses, studySource, now: () => time });
  const upload = createUploadPdfStudy({ studies, directory, storage: world.storage, extraction: createFakePdfExtraction(), generateId: randomUUID });
  const pdf = await upload({
    actor: world.actors.p1, patientId: world.p1.id, type: "ECG", signal: new AbortController().signal,
    readBytes: async () => new TextEncoder().encode("%PDF-1.4\n% synthetic\n%%EOF"),
  });
  return {
    ...world, predict, query,
    scope: { tenantId: world.tenantA.id, studyId: pdf.studyId },
    request: () => request({ actor: world.actors.p1, studyId: pdf.studyId, capability: "ECG_UNIFIED_V1" }),
    advance: (ms: number) => { time = new Date(time.getTime() + ms); },
  };
}

describe("SHD en el informe integrado con SQL real", () => {
  it("persiste el componente sin migración y lo leen el paciente y su médico", async () => {
    const w = await setup();
    const pending = await w.request();
    await pending.run();
    const target = { ...w.scope, analysisId: pending.analysis.analysisId };
    const saved = await analyses.findIntegratedById(target);
    expect(saved).toMatchObject({ status: "COMPLETED", failureCode: null });
    expect(saved?.integratedResult.components.shd).toMatchObject({
      status: "COMPLETED", modelName: "shd-synthetic", modelVersion: "synthetic-v1", preprocessingReference: "synthetic-shd-prep", result,
    });
    for (const actor of [w.actors.p1, w.actors.doctor1]) {
      expect(await w.query({ ...target, actor })).toMatchObject({ coverage: "PARTIAL", contributions: [{ component: "shd" }] });
    }
  });

  it("rechaza desde otra clínica sin ejecutar ni cambiar el pedido", async () => {
    const w = await setup();
    const pending = await w.request();
    await pending.run();
    const target = { ...w.scope, analysisId: pending.analysis.analysisId };
    const before = await analyses.findIntegratedById(target);
    await expect(w.query({ ...target, actor: w.actors.doctorB })).rejects.toBeInstanceOf(AnalysisNotFoundError);
    expect(await analyses.findIntegratedById({ ...target, tenantId: w.tenantB.id })).toBeNull();
    expect(await analyses.findIntegratedById(target)).toEqual(before);
    expect(w.predict).toHaveBeenCalledTimes(1);
  });

  it("vence un componente SHD abandonado", async () => {
    const w = await setup();
    const pending = await w.request();
    w.advance(120_000);
    const target = { ...w.scope, analysisId: pending.analysis.analysisId };
    expect(await w.query({ ...target, actor: w.actors.p1 })).toMatchObject({
      coverage: "NONE", components: { shd: { status: "FAILED", failureCode: "TIMEOUT" } },
    });
  });

  it("sigue leyendo un documento guardado antes de sumar SHD", async () => {
    const w = await setup();
    const integratedResult = createUnifiedReport({
      analysisId: randomUUID(), studyId: w.scope.studyId, requestedByUserId: w.actors.p1.userId, requestedAt,
      capabilities: { echonext: { status: "NOT_AVAILABLE", reason: "Anterior." }, e022: { status: "AVAILABLE" } },
    });
    await analyses.insertIntegratedPending({ ...w.scope, requestedByUserId: w.actors.p1.userId, integratedResult });
    const saved = await analyses.findIntegratedById({ ...w.scope, analysisId: integratedResult.analysisId });
    expect(saved?.integratedResult.capabilities).not.toHaveProperty("shd");
    expect(publishUnifiedReport(saved?.integratedResult).coverage).toBe("WAITING");
  });
});
