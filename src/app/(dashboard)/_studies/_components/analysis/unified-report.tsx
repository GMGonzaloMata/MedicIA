import type { UnifiedReportPublication } from "@/modules/analyses/domain/unified-report";
import { FINDING_KEYS } from "@/modules/analyses/domain/findings";

import { ANALYSIS_FAILURE_MESSAGES, ANALYSIS_MESSAGES, formatAnalysisDate, formatPercent } from "../../_lib/analysis-messages";
import { COMPOSITE_NOTE, findingLabel } from "../../_lib/findings-labels";
import { AnalysisDisclaimer } from "./analysis-disclaimer";
import { StructuralHeartCard } from "./structural-heart-card";

const names = { echonext: "EchoNext-Mini", e022: "E022", shd: "SHD", hvi: "HVI" } as const;
const progressLabels = { PENDING: "pendiente", PROCESSING: "procesando", COMPLETED: "completado", FAILED: "falló" } as const;
// Las claves son los nombres de las variables del modelo.
const shdFieldLabels = {
  ["age_at_ecg"]: "edad",
  sex: "sexo",
  ["ventricular_rate"]: "frecuencia ventricular",
  ["pr_interval"]: "intervalo PR",
  ["qrs_duration"]: "duración del QRS",
  ["qt_corrected"]: "QT corregido",
} as const;
const scoreFormat = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 6 });
const professionalWarning = "Son posibles hallazgos de apoyo clínico, no un diagnóstico, y requieren la evaluación de un profesional.";
const shdWarning = "Es la estimación de un modelo de investigación sin calibrar: el porcentaje no es la probabilidad de tener la enfermedad. Es un posible hallazgo de apoyo clínico, no un diagnóstico, y requiere la evaluación de un profesional.";

type Published = Extract<UnifiedReportPublication, { coverage: "COMPLETE" | "PARTIAL" }>;
type Contribution = Published["contributions"][number];

// Indicador de cardiopatía estructural: misma tarjeta para cualquier modelo. A la vista queda lo que la persona
// necesita; la procedencia se consulta en el desplegable. El título se muestra cuando hay que distinguir modelos.
function StructuralIndicator({ id, model, title, value, execution, description, showTitle, detail }: {
  id: string;
  model: keyof typeof names;
  title: string;
  value: number;
  execution: Contribution["execution"];
  description: string;
  showTitle: boolean;
  detail?: string;
}) {
  return (
    <div role="group" aria-labelledby={`${id}-indicator-title`} className="min-w-0 space-y-2">
      <h4 id={`${id}-indicator-title`} className={showTitle ? "font-medium" : "sr-only"}>{title}</h4>
      <StructuralHeartCard idPrefix={id} label={findingLabel("shd")} meterLabel={title} value={value}>
        <p className="text-sm leading-relaxed text-muted">{description}</p>
        {detail ? <p className="text-sm text-muted">{detail}</p> : null}
        <details className="text-sm text-muted">
          <summary className="w-fit cursor-pointer rounded-control font-semibold outline-offset-2 focus-visible:outline-2 focus-visible:outline-ring">Detalles del modelo</summary>
          <div className="mt-2 space-y-1">
            <p>{names[model]} · {execution.modelName} · versión {execution.modelVersion}</p>
            <p>Preparación: {execution.preprocessingReference} · Ejecución: {formatAnalysisDate(new Date(execution.finishedAt))}</p>
          </div>
        </details>
      </StructuralHeartCard>
    </div>
  );
}

// Cada indicador repite la misma jerarquía: ningún modelo se destaca sobre otro.
function Indicator({ id, model, title, value, execution, note, detail }: {
  id: string;
  model: keyof typeof names;
  title: string;
  value: string;
  execution: Contribution["execution"];
  note: string;
  detail?: string;
}) {
  return (
    <div role="group" aria-labelledby={`${id}-indicator-title`} className="min-w-0 space-y-2">
      <h4 id={`${id}-indicator-title`} className="font-medium">{title}</h4>
      <p className="font-label text-2xl font-semibold tabular-nums">{value}</p>
      <p className="text-sm text-muted">{names[model]} · {execution.modelName} · versión {execution.modelVersion}</p>
      <p className="text-sm text-muted">Preparación: {execution.preprocessingReference} · Ejecución: {formatAnalysisDate(new Date(execution.finishedAt))}</p>
      <p className="text-sm">{note}</p>
      {detail ? <p className="text-sm text-muted">{detail}</p> : null}
    </div>
  );
}

export function UnifiedReport({ report }: { report: UnifiedReportPublication }) {
  const published = report.coverage === "PARTIAL" || report.coverage === "COMPLETE";
  const contributions = published ? report.contributions : [];
  const mini = contributions.find((item) => item.component === "echonext");
  const e022 = contributions.find((item) => item.component === "e022");
  const shd = contributions.find((item) => item.component === "shd");
  const hvi = contributions.find((item) => item.component === "hvi");
  // Un informe anterior a SHD se ve como siempre: su compuesto de EchoNext-Mini queda en la lista.
  const structuralSection = Boolean(shd) || (mini !== undefined && report.capabilities.shd !== undefined);
  const missingFields = shd?.component === "shd" ? shd.execution.result.missingFields : [];
  const requester = published ? report.requestedBy : undefined;
  const requesterLabel = requester?.kind === "PATIENT" ? ANALYSIS_MESSAGES.requestedByPatient : requester?.fullName;
  const modelKeys = ["e022", "echonext", "shd", "hvi"] as const;
  // Con SHD como único resultado no se muestran los datos del pedido (están en el historial) ni la cobertura.
  const onlyShd = Boolean(shd) && !mini && !e022 && !hvi;
  const requestDetails = (
    <>
      <p className="font-label text-sm text-muted">Pedido {report.analysisId} · {formatAnalysisDate(new Date(report.requestedAt))}</p>
      {requesterLabel ? <p className="text-sm text-muted">Pedido por: {requesterLabel}</p> : null}
      <div className="text-sm text-muted">
        {modelKeys.map((component) => {
          const execution = report.components[component];
          return execution ? <p key={component}>{names[component]}: {progressLabels[execution.status]}{execution.failureCode ? ` — ${ANALYSIS_FAILURE_MESSAGES[execution.failureCode]}` : ""}</p> : null;
        })}
      </div>
    </>
  );
  const coverageNotes = (
    <aside aria-label="Completitud del informe" className="text-sm text-muted">
      {(["echonext", "e022", "shd", "hvi"] as const).map((component) => report.capabilities[component]?.status === "NOT_AVAILABLE"
        ? <p key={component}>{names[component]} no disponible (NOT_AVAILABLE). No se ejecutó. Esto no equivale a un hallazgo negativo.</p>
        : null)}
      {report.coverage === "PARTIAL" ? <p>El informe incluye solo las contribuciones válidas. La información ausente no se reemplaza por ceros.</p> : null}
    </aside>
  );

  return (
    <div className="flex min-w-0 flex-col gap-4 [overflow-wrap:anywhere]">
      <div role="status" aria-live="polite">
        {report.coverage === "WAITING" ? <p className="font-medium">{ANALYSIS_MESSAGES.progress}</p> : null}
        {report.coverage === "NONE" ? <p className="font-medium text-danger">No se obtuvo un resultado válido.</p> : null}
        {published ? <p className="font-medium text-primary">{report.coverage === "PARTIAL" ? "Informe parcial" : "Informe completo"}</p> : null}
      </div>
      {onlyShd ? null : requestDetails}
      {published ? (
        <>
          {onlyShd ? null : <p className="text-sm text-muted">{professionalWarning}</p>}
          {e022 || mini ? (
            <section aria-labelledby="ventricular-title" className="flex flex-col gap-4 rounded-card border border-border bg-panel p-4 sm:p-6">
              <h3 id="ventricular-title" className="text-lg font-semibold">Función ventricular</h3>
              <p className="text-sm text-muted">Indicadores independientes de posible FEVI ≤45 %. No son una estimación numérica de la FEVI.</p>
              <div className="grid min-w-0 gap-6 sm:grid-cols-2">
                {mini?.component === "echonext" ? (
                  <Indicator id="echonext" model="echonext" title="Probabilidad estimada de posible FEVI ≤45 %" value={formatPercent(mini.execution.result.lvef_lte_45)}
                    execution={mini.execution} note={ANALYSIS_MESSAGES.disclaimer} />
                ) : null}
                {e022?.component === "e022" ? (
                  <Indicator id="e022" model="e022" title="Puntuación de investigación para posible FEVI ≤45 %" value={scoreFormat.format(e022.execution.result.score)}
                    execution={e022.execution} note="Es una puntuación de investigación, no un valor de FEVI ni una probabilidad clínicamente calibrada."
                    detail="El modelo completa internamente los datos ausentes." />
                ) : null}
              </div>
            </section>
          ) : null}
          {hvi?.component === "hvi" ? (
            <section aria-labelledby="wall-title" className="flex flex-col gap-4 rounded-card border border-border bg-panel p-4 sm:p-6">
              <h3 id="wall-title" className="text-lg font-semibold">Grosor de la pared ventricular</h3>
              <p className="text-sm text-muted">Indicador de posible hipertrofia (pared ≥ 13 mm). No es un diagnóstico de hipertrofia ventricular ni una medida de masa indexada.</p>
              <div className="grid min-w-0 gap-6 sm:grid-cols-2">
                <Indicator id="hvi" model="hvi" title="Puntuación de investigación para posible hipertrofia (pared ≥ 13 mm)" value={scoreFormat.format(hvi.execution.result.score)}
                  execution={hvi.execution} note="Es una puntuación exploratoria, sin calibrar y sin validación clínica: no es una probabilidad ni un valor de grosor."
                  detail="El modelo completa los datos ausentes, salvo el sexo: sin sexo no se calcula la puntuación." />
              </div>
            </section>
          ) : null}
          {structuralSection ? (
            <section aria-labelledby="structural-title" className="flex flex-col gap-4">
              <h3 id="structural-title" className="font-semibold">{ANALYSIS_MESSAGES.resultTitle}</h3>
              {shd ? <p className="rounded-control border border-border bg-elevated px-3 py-2 text-sm text-foreground">{shdWarning}</p> : null}
              {mini ? <AnalysisDisclaimer /> : null}
              {shd && mini ? <p className="text-sm text-muted">Indicadores independientes. Cada uno proviene de un modelo distinto y no se combinan.</p> : null}
              <div className="flex min-w-0 flex-col gap-6">
                {shd?.component === "shd" ? (
                  <StructuralIndicator id="shd" model="shd" title="Puntuación de investigación de posible cardiopatía estructural moderada o mayor"
                    value={shd.execution.result.score} execution={shd.execution} showTitle={!onlyShd}
                    description="Estimación de que haya una posible cardiopatía estructural moderada o mayor, calculada con el trazado y los datos del PDF."
                    detail={missingFields.length > 0
                      ? `Datos no utilizados (ausentes o fuera de rango): ${missingFields.map((field) => shdFieldLabels[field]).join(", ")}. El modelo los completa internamente.`
                      : undefined} />
                ) : null}
                {mini?.component === "echonext" ? (
                  <StructuralIndicator id="echonext-structural" model="echonext" title="Probabilidad estimada de posible cardiopatía estructural"
                    value={mini.execution.result.shd} execution={mini.execution} showTitle
                    description={`${findingLabel("shd")} (${COMPOSITE_NOTE})`} />
                ) : null}
              </div>
            </section>
          ) : null}
          {mini?.component === "echonext" ? (
            <section aria-labelledby="other-findings-title" className="space-y-3">
              <h3 id="other-findings-title" className="text-lg font-semibold">Otros posibles hallazgos de EchoNext-Mini</h3>
              <ul className="divide-y divide-border">
                {FINDING_KEYS.filter((key) => key !== "lvef_lte_45" && !(structuralSection && key === "shd")).map((key) => (
                  <li key={key} className="flex flex-wrap justify-between gap-2 py-3 text-sm">
                    <span>{findingLabel(key)}{key === "shd" ? ` (${COMPOSITE_NOTE})` : ""}</span>
                    <span className="font-label tabular-nums">{formatPercent(mini.execution.result[key])}</span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </>
      ) : null}
      {onlyShd ? null : coverageNotes}
    </div>
  );
}
