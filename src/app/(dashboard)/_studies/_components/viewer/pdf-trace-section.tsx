import { Buffer } from "node:buffer";

import { getConfiguredStudyTraceImage } from "@/modules/studies/composition";
import type { StudyActor } from "@/modules/studies/domain/study-access";

import { PdfTraceImage } from "./pdf-trace-image";

export async function PdfTraceSection({ actor, studyId }: { actor: StudyActor; studyId: string }) {
  let source: string | null = null;

  try {
    const result = await getConfiguredStudyTraceImage({ actor, studyId });
    if (result.status === "READY") source = `data:image/png;base64,${Buffer.from(result.png).toString("base64")}`;
  } catch (error) {
    console.error(`[estudios] no se pudo obtener el trazado (${error instanceof Error ? error.name : "UnknownError"})`);
  }

  return source ? (
    <PdfTraceImage src={source} />
  ) : (
    <p role="status" className="rounded-card border border-dashed border-border px-4 py-6 text-center text-sm text-muted">
      El trazado no está disponible. Podés pedir y consultar el análisis igual.
    </p>
  );
}
