import Link from "next/link";

import type { IntegratedHistoryItem, IntegratedHistoryState } from "@/modules/analyses/application/use-cases/list-integrated-analyses";

import { ClinicalIcon } from "../../../_components/clinical-icon";
import { ANALYSIS_MESSAGES, formatAnalysisDate } from "../../_lib/analysis-messages";

// El estado siempre va escrito; el color solo lo refuerza.
const STATES: Record<IntegratedHistoryState, { label: string; tone: string }> = {
  ["IN_PROGRESS"]: { label: "En curso", tone: "bg-info-surface text-info" },
  COMPLETE: { label: "Completo", tone: "bg-success-surface text-success" },
  PARTIAL: { label: "Parcial", tone: "bg-success-surface text-success" },
  FAILED: { label: "Falló", tone: "bg-warning-surface text-warning" },
};

export function IntegratedHistory({ studyId, items, selectedId }: {
  studyId: string;
  items: IntegratedHistoryItem[];
  selectedId: string | null;
}) {
  return (
    <section aria-labelledby="integrated-history-title" className="flex min-w-0 flex-col gap-3">
      <h3 id="integrated-history-title" className="font-semibold">{ANALYSIS_MESSAGES.historyTitle}</h3>
      {items.length === 0 ? <p className="text-sm text-muted">{ANALYSIS_MESSAGES.empty}</p> : null}
      <ol className="flex flex-col gap-2">
        {items.map((item) => {
          const date = formatAnalysisDate(item.requestedAt);
          const isSelected = item.id === selectedId;
          return (
            <li
              key={item.id}
              aria-current={isSelected ? "true" : undefined}
              className={`flex flex-col gap-2 rounded-card border p-3 text-sm ${isSelected ? "border-primary bg-primary/[0.04]" : "border-border"}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold tabular-nums">{date}</span>
                <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-label text-xs font-semibold ${STATES[item.state].tone}`}>
                  <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
                  {STATES[item.state].label}
                </span>
              </div>
              <span className="break-words text-muted">
                Pedido por: {item.requestedBy.kind === "PATIENT" ? ANALYSIS_MESSAGES.requestedByPatient : item.requestedBy.fullName}
              </span>
              <Link
                href={`/studies/${studyId}?analysisId=${item.id}`}
                aria-label={`Ver resultado del análisis del ${date}`}
                className="relative inline-flex h-9 items-center gap-1.5 self-start rounded-control px-2 text-sm font-semibold text-primary outline-offset-2 after:absolute after:inset-x-0 after:-inset-y-1 after:content-[''] hover:bg-primary/10 focus-visible:outline-2 focus-visible:outline-ring"
              >
                Ver resultado
                <ClinicalIcon name="arrow" />
              </Link>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
