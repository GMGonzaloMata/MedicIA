import { Buffer } from "node:buffer";

import { decodePdfStudy } from "../../domain/pdf-study-format";
import type { StudyActor } from "../../domain/study-access";
import { StoredStudyCorruptError } from "../../domain/stored-study-format";
import type { PdfTraceRenderer } from "../ports/out/pdf-trace-renderer";
import type { StudyFileStorage } from "../ports/out/study-file-storage";
import type { StudyRepository } from "../ports/out/study-repository";
import type { createAuthorizeStudy } from "./authorize-study";

interface GetStudyTraceImageDependencies {
  studies: StudyRepository;
  storage: StudyFileStorage;
  authorizeStudy: ReturnType<typeof createAuthorizeStudy>;
  renderer: PdfTraceRenderer;
}

export type StudyTraceImage = { status: "READY"; png: Uint8Array } | { status: "NO_ACCESS" | "UNAVAILABLE" };

// Autoriza antes de tocar el almacenamiento. El original solo viaja al renderizador del servidor: quien consulta
// recibe la imagen recortada o nada.
export function createGetStudyTraceImage({ studies, storage, authorizeStudy, renderer }: GetStudyTraceImageDependencies) {
  return async ({ actor, studyId }: { actor: StudyActor; studyId: string }): Promise<StudyTraceImage> => {
    const authorization = await authorizeStudy({ actor, studyId });
    if (authorization.status === "NO_ACCESS") return { status: "NO_ACCESS" };
    const study = await studies.findById({ tenantId: actor.tenantId, studyId });
    if (!study) return { status: "NO_ACCESS" };
    if (!study.storageKey.endsWith(".pdfecg1")) return { status: "UNAVAILABLE" };

    let bytes: Uint8Array | null;
    try {
      bytes = await storage.get(study.storageKey);
    } catch {
      return { status: "UNAVAILABLE" };
    }
    if (!bytes) return { status: "UNAVAILABLE" };

    let original: Uint8Array;
    try {
      original = Uint8Array.from(Buffer.from(decodePdfStudy(bytes).originalPdfBase64, "base64"));
    } catch (error) {
      if (error instanceof StoredStudyCorruptError) return { status: "UNAVAILABLE" };
      throw error;
    }
    const png = await renderer.render({ bytes: original });
    return png ? { status: "READY", png } : { status: "UNAVAILABLE" };
  };
}
