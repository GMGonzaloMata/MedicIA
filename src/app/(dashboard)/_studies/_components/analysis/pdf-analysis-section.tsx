import { createIntegratedHistoryQuery } from "@/modules/analyses/composition";
import type { IntegratedHistoryItem } from "@/modules/analyses/application/use-cases/list-integrated-analyses";
import type { AnalysisActor } from "@/modules/analyses/domain/analysis";

import { IntegratedAnalysisSection } from "./integrated-analysis-section";
import { IntegratedHistory } from "./integrated-history";

// Informe del pedido elegido (o del más reciente) junto al historial. Consultar nunca pide un análisis.
export async function PdfAnalysisSection({ actor, studyId, analysisId }: { actor: AnalysisActor; studyId: string; analysisId?: string }) {
  let items: IntegratedHistoryItem[] | null = null;

  try {
    items = await createIntegratedHistoryQuery()({ actor, studyId });
  } catch (error) {
    console.error(`[análisis] no se pudo listar (${error instanceof Error ? error.name : "UnknownError"})`);
  }

  const found = items?.some((item) => item.id === analysisId) ?? false;
  // Sin historial no se puede saber si el pedido existe: lo resuelve la propia lectura del informe.
  const selectedId = items ? (found ? analysisId : items[0]?.id) : analysisId;
  const isMissing = Boolean(items && analysisId && !found);

  return (
    <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-start">
      <div className="flex min-w-0 flex-col gap-3">
        {isMissing ? (
          <p role="alert" className="rounded-control border border-warning/40 bg-warning-surface p-3 text-sm text-foreground">
            El análisis pedido no está disponible.{selectedId ? " Te mostramos el más reciente." : ""}
          </p>
        ) : null}
        <IntegratedAnalysisSection studyId={studyId} analysisId={selectedId} />
      </div>
      <div className="min-w-0 rounded-panel border border-border bg-card p-4 sm:p-6">
        {items ? (
          <IntegratedHistory studyId={studyId} items={items} selectedId={selectedId ?? null} />
        ) : (
          <p role="alert" className="text-sm">No pudimos leer el historial. Recargá la página para intentar de nuevo.</p>
        )}
      </div>
    </div>
  );
}
