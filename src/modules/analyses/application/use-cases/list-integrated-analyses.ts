import type { AnalysisActor, AnalysisSummary } from "../../domain/analysis";
import { AnalysisNotFoundError } from "../../domain/analysis-errors";
import { publishUnifiedReport } from "../../domain/unified-report";
import type { IntegratedAnalysisRepository } from "../ports/out/analysis-repository";
import type { IntegratedStudySource } from "../ports/out/study-source";

export type IntegratedHistoryState = "IN_PROGRESS" | "COMPLETE" | "PARTIAL" | "FAILED";

// Sin puntuaciones ni hallazgos: los resultados se leen solo al abrir un análisis.
export interface IntegratedHistoryItem {
  id: string;
  requestedAt: Date;
  requestedBy: AnalysisSummary["requestedBy"];
  state: IntegratedHistoryState;
}

interface ListIntegratedAnalysesDependencies {
  analyses: Pick<IntegratedAnalysisRepository, "listIntegratedByStudy" | "expireIntegratedStale">;
  studySource: Pick<IntegratedStudySource, "authorize">;
  now: () => Date;
}

const STATES = { WAITING: "IN_PROGRESS", COMPLETE: "COMPLETE", PARTIAL: "PARTIAL", NONE: "FAILED" } as const;

// Del más reciente al más antiguo. Como la consulta de un informe, antes cierra los pedidos abandonados.
export function createListIntegratedAnalyses({ analyses, studySource, now }: ListIntegratedAnalysesDependencies) {
  return async ({ actor, studyId }: { actor: AnalysisActor; studyId: string }): Promise<IntegratedHistoryItem[]> => {
    const authorization = await studySource.authorize({ actor, studyId });
    if (authorization.status === "NO_ACCESS") throw new AnalysisNotFoundError();
    await analyses.expireIntegratedStale({ tenantId: actor.tenantId, studyId, now: now() });
    const rows = await analyses.listIntegratedByStudy({ tenantId: actor.tenantId, studyId });
    return rows.map((row) => ({
      id: row.id,
      requestedAt: row.requestedAt,
      requestedBy: row.requestedBy.kind === "PATIENT" ? { kind: "PATIENT" } : { kind: "DOCTOR", fullName: row.requestedBy.fullName },
      state: STATES[publishUnifiedReport(row.integratedResult).coverage],
    }));
  };
}
