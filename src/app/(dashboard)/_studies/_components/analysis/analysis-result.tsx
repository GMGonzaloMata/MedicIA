import type { AnalysisResult as AnalysisResultView } from "@/modules/analyses/domain/analysis";

import { ANALYSIS_MESSAGES } from "../../_lib/analysis-messages";
import { COMPOSITE_DESCRIPTION, heartLabel } from "../../_lib/findings-labels";
import { AnalysisDisclaimer } from "./analysis-disclaimer";
import { StructuralHeartCard, type HeartIndicator } from "./structural-heart-card";

// La pantalla muestra tres de los doce valores, en este orden fijo: el compuesto «cardiopatía estructural», la fracción
// de eyección reducida y el engrosamiento de la pared. Los otros nueve se guardan con el análisis (trazabilidad) pero
// no se muestran ni llegan al navegador: este componente se arma en el servidor.
const SHOWN_KEYS = ["shd", "lvef_lte_45", "lvwt_gte_13"] as const;

// Resultado de un análisis: el corazón con una flecha por cada variable mostrada.
export function AnalysisResult({ result }: { result: AnalysisResultView }) {
  const indicators: HeartIndicator[] = SHOWN_KEYS.map((key) => ({
    id: `analysis-${key}`,
    label: heartLabel(key),
    value: result.probabilities.find((item) => item.key === key)?.value ?? null,
  }));
  const available = indicators.some(({ value }) => value !== null);

  return (
    <section aria-labelledby="analysis-result-title" className="flex flex-col gap-4">
      <h3 id="analysis-result-title" className="font-semibold">
        {ANALYSIS_MESSAGES.resultTitle}
      </h3>
      <AnalysisDisclaimer />
      {available ? (
        <StructuralHeartCard idPrefix="analysis" indicators={indicators}>
          <p className="text-sm leading-relaxed text-muted">{COMPOSITE_DESCRIPTION}</p>
        </StructuralHeartCard>
      ) : (
        <p role="alert" className="text-base">
          {ANALYSIS_MESSAGES.notAvailable}
        </p>
      )}
    </section>
  );
}
