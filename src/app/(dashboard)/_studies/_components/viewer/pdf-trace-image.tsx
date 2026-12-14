"use client";

import { useState } from "react";

import { secondaryButtonClassName } from "@/components/form/button-styles";

// Imagen del documento, sin redibujar ni filtrar. Ampliada se desplaza dentro de su propio recuadro, sin desbordar
// la página.
export function PdfTraceImage({ src }: { src: string }) {
  const [isZoomed, setZoomed] = useState(false);

  return (
    <figure className="flex min-w-0 flex-col gap-3">
      <figcaption className="text-sm text-muted">
        Vista de la zona del trazado del PDF original, sin los datos del paciente. No es una interpretación del ECG.
      </figcaption>
      <button type="button" aria-pressed={isZoomed} onClick={() => setZoomed((value) => !value)} className={`${secondaryButtonClassName} self-start`}>
        {isZoomed ? "Ajustar al ancho" : "Ampliar imagen"}
      </button>
      <div
        role="region"
        aria-label="Trazado del electrocardiograma"
        tabIndex={0}
        className="max-h-[80vh] min-w-0 overflow-auto rounded-control border border-border outline-offset-2 focus-visible:outline-2 focus-visible:outline-ring"
      >
        {/* La imagen llega embebida desde el servidor: next/image no puede optimizar una dirección `data:`. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt="Imagen del trazado del electrocardiograma tal como lo imprimió el equipo"
          className={isZoomed ? "block w-[1900px] max-w-none" : "block h-auto w-full"}
        />
      </div>
    </figure>
  );
}
