import type { ReactNode } from "react";

import { formatPercent } from "../../_lib/analysis-messages";
import { AnalysisHeart } from "./analysis-heart";

// Una variable del resultado: su nombre, su valor (0 a 1) o `null` si el modelo no devolvió resultado, y una aclaración
// opcional que se muestra junto a la flecha.
export interface HeartIndicator {
  id: string;
  label: string;
  value: number | null;
  note?: string;
}

export const UNAVAILABLE_TEXT = "No disponible";

// Alto de referencia de cada fila (igual a `min-h-24`): si una nota la agranda, las flechas siguen terminando en su
// valor y solo cambia cuánto se reparten sobre el corazón.
const ROW_HEIGHT = 96;
// Cuánto se acerca cada flecha, en vertical, al centro del corazón: nacen de zonas distintas sin salirse de él.
const ARROW_SPREAD = 0.7;

function roundedPercent(value: number): number {
  return Math.round(value * 1000) / 10;
}

// Línea del corazón a su valor. Cada fila tiene la suya: nace más cerca del centro del corazón y termina, con un
// punto, al lado del centro de su valor.
function Arrow({ offset, delay }: { offset: number; delay: number }) {
  const startY = ROW_HEIGHT / 2 + offset * ROW_HEIGHT * ARROW_SPREAD;
  const endY = ROW_HEIGHT / 2;

  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 96 ${ROW_HEIGHT}`}
      className="hidden h-24 w-24 shrink-0 self-center overflow-visible @min-[30rem]:block"
    >
      <path
        d={`M 0 ${startY} C 44 ${startY}, 52 ${endY}, 86 ${endY}`}
        pathLength={1}
        fill="none"
        stroke="var(--primary)"
        strokeWidth={1.75}
        strokeDasharray={1}
        className="animate-draw-line motion-reduce:animate-none"
        style={{ animationDelay: `${0.4 + delay}s` }}
      />
      <circle cx={0} cy={startY} r={6} fill="var(--primary)" fillOpacity={0.35} className="origin-center animate-ping [transform-box:fill-box] motion-reduce:animate-none" />
      <circle cx={0} cy={startY} r={3.5} fill="var(--primary)" />
      <circle cx={90} cy={endY} r={3.5} fill="var(--primary)" />
    </svg>
  );
}

function Callout({ indicator, delay }: { indicator: HeartIndicator; delay: number }) {
  const { label, value, note } = indicator;
  const text = value === null ? UNAVAILABLE_TEXT : formatPercent(value);

  return (
    <div
      className="flex w-full min-w-0 max-w-md animate-callout-in self-center flex-col gap-2 rounded-panel border border-primary/40 bg-card px-5 py-3 shadow-[0_10px_30px_-14px_var(--primary)] motion-reduce:animate-none @min-[30rem]:flex-1"
      style={{ animationDelay: `${1 + delay}s` }}
    >
      <div className="flex items-center justify-between gap-4">
        <p className="text-sm font-semibold leading-snug">{label}</p>
        <p
          className={
            value === null
              ? "whitespace-nowrap text-sm font-semibold text-muted"
              : "whitespace-nowrap font-sans text-2xl font-extrabold leading-none tracking-tight tabular-nums"
          }
        >
          {text}
        </p>
      </div>
      {value === null ? null : (
        <div
          role="meter"
          aria-label={`${label}: ${text}`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={roundedPercent(value)}
          className="h-2 w-full overflow-hidden rounded-full bg-elevated"
        >
          <div className="h-full bg-primary" style={{ width: `${roundedPercent(value)}%` }} />
        </div>
      )}
      {note && value !== null ? <p className="text-sm leading-snug text-foreground">{note}</p> : null}
    </div>
  );
}

// Resultado con el corazón y una flecha por variable, de una a tres. Todas usan el mismo estilo y el mismo orden, sin
// umbrales ni colores que cambien según el valor, para que ninguna se destaque sobre otra. La flecha es decorativa: el
// nombre y el valor están siempre escritos.
export function StructuralHeartCard({ idPrefix, indicators, children }: {
  idPrefix: string;
  indicators: readonly HeartIndicator[];
  children?: ReactNode;
}) {
  const center = (indicators.length - 1) / 2;

  return (
    <div className="@container flex flex-col gap-5 rounded-panel border border-primary/30 bg-primary/[0.04] p-4 sm:p-5">
      <div className="flex flex-col items-center gap-5 py-2 @min-[30rem]:flex-row @min-[30rem]:justify-center @min-[30rem]:gap-0">
        <AnalysisHeart idPrefix={idPrefix} />
        <ul className="flex w-full min-w-0 flex-col items-center gap-3 @min-[30rem]:-ml-16 @min-[30rem]:w-[26rem] @min-[30rem]:shrink @min-[30rem]:items-stretch @min-[30rem]:gap-3">
          {indicators.map((indicator, index) => (
            <li key={indicator.id} className="flex w-full min-w-0 items-stretch justify-center @min-[30rem]:min-h-24 @min-[30rem]:justify-start">
              <Arrow offset={center - index} delay={index * 0.25} />
              <Callout indicator={indicator} delay={index * 0.25} />
            </li>
          ))}
        </ul>
      </div>
      {children}
    </div>
  );
}
