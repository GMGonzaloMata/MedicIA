import type { AnalysisResult as AnalysisResultView } from "@/modules/analyses/domain/analysis";

import { ANALYSIS_MESSAGES } from "../../_lib/analysis-messages";
import { COMPOSITE_DESCRIPTION, findingLabel } from "../../_lib/findings-labels";
import { AnalysisDisclaimer } from "./analysis-disclaimer";
import { StructuralHeartCard } from "./structural-heart-card";

// La pantalla muestra solo el compuesto «cardiopatía estructural». Los otros once valores se guardan con el análisis
// (trazabilidad) pero no se muestran ni llegan al navegador: este componente se arma en el servidor.
const COMPOSITE_KEY = "shd";

// Resultado de un análisis: solo el compuesto, en la tarjeta de cardiopatía estructural.
export function AnalysisResult({ result }: { result: AnalysisResultView }) {
  const composite = result.probabilities.find(({ key }) => key === COMPOSITE_KEY);

  return (
    <section aria-labelledby="analysis-result-title" className="flex flex-col gap-4">
      <h3 id="analysis-result-title" className="font-semibold">
        {ANALYSIS_MESSAGES.resultTitle}
      </h3>
      <AnalysisDisclaimer />
      {composite ? (
        <StructuralHeartCard
          idPrefix="analysis"
          label={findingLabel(COMPOSITE_KEY)}
          meterLabel={findingLabel(COMPOSITE_KEY)}
          value={composite.value}
        >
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
