"use client";

import { useEffect, useRef, useState } from "react";

import { secondaryButtonClassName } from "@/components/form/button-styles";

import { STUDY_MESSAGES } from "../_lib/study-messages";

interface PdfDropzoneProps {
  selectedFile: File | null;
  error: string | null;
  maxBytes: number;
  disabled: boolean;
  onChange: (file: File | null, error: string | null) => void;
}

export function PdfDropzone({ selectedFile, error, maxBytes, disabled, onChange }: PdfDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const pickerRef = useRef<HTMLButtonElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isRemoved, setIsRemoved] = useState(false);

  useEffect(() => {
    // Evita abrir el archivo si se suelta fuera del destino, solo mientras esta carga PDF está montada.
    const preventFileNavigation = (event: DragEvent) => {
      if (event.dataTransfer?.types.includes("Files")) event.preventDefault();
    };
    window.addEventListener("dragover", preventFileNavigation);
    window.addEventListener("drop", preventFileNavigation);
    return () => {
      window.removeEventListener("dragover", preventFileNavigation);
      window.removeEventListener("drop", preventFileNavigation);
    };
  }, []);

  function selectFiles(files: File[]) {
    if (disabled || files.length === 0) return;
    const file = files[0];
    const message = files.length > 1 ? STUDY_MESSAGES.pdfMultiple
      : !/\.pdf$/i.test(file.name) ? STUDY_MESSAGES.pdfExtension
      : file.size === 0 ? STUDY_MESSAGES.fileMissing
      : file.size > maxBytes ? STUDY_MESSAGES.fileTooLarge : null;
    setIsRemoved(false);
    onChange(message ? null : file, message);
    // El archivo fuente vive en el formulario, no en FileList: permite volver a elegir el mismo PDF.
    if (inputRef.current) inputRef.current.value = "";
  }

  return (
    <section
      aria-label="Carga de PDF"
      onDragOver={(event) => event.preventDefault()}
      onDragEnter={(event) => { event.preventDefault(); if (!disabled) setIsDragging(true); }}
      onDragLeave={(event) => {
        if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setIsDragging(false);
      }}
      onDrop={(event) => { event.preventDefault(); setIsDragging(false); selectFiles(Array.from(event.dataTransfer.files)); }}
      className={`flex min-w-0 flex-col items-center gap-3 rounded-panel border-2 border-dashed p-5 text-center transition-colors motion-reduce:transition-none sm:p-6 ${isDragging && !disabled ? "border-primary bg-primary/10" : "border-input-border bg-elevated/40"}`}
    >
      <span aria-hidden="true" className="flex size-12 items-center justify-center rounded-full bg-primary/15 text-primary">
        <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5" />
          <path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
        </svg>
      </span>
      <label htmlFor="study-file" className="font-label text-sm font-medium text-muted">Archivo del electrocardiograma</label>
      <p className="text-base font-semibold text-foreground">{isDragging && !disabled ? "Soltá el PDF acá" : "Arrastrá un PDF o elegilo desde tu dispositivo"}</p>
      <input
        ref={inputRef} id="study-file" type="file" accept=".pdf" multiple disabled={disabled}
        aria-describedby={`study-file-hint pdf-availability${error ? " study-feedback" : ""}`}
        aria-invalid={error ? true : undefined}
        onChange={(event) => selectFiles(Array.from(event.target.files ?? []))}
        className="sr-only"
        tabIndex={-1}
      />
      <div aria-live="polite" aria-atomic="true" className="w-full min-w-0 text-sm text-foreground">
        {selectedFile ? (
          <div className="flex items-center gap-3 rounded-control border border-border bg-card px-3 py-2 text-left">
            <svg aria-hidden="true" viewBox="0 0 24 24" className="size-6 shrink-0 text-primary" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round">
              <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Z" />
              <path d="M14 3v5h5" />
            </svg>
            <div className="min-w-0">
              <p className="break-words [overflow-wrap:anywhere] font-medium">{selectedFile.name}</p>
              <p className="text-muted">{selectedFile.size.toLocaleString("es-AR")} bytes</p>
            </div>
          </div>
        ) : <p className="text-muted">{isRemoved ? STUDY_MESSAGES.pdfRemoved : "Ningún PDF seleccionado."}</p>}
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        <button ref={pickerRef} type="button" disabled={disabled} onClick={() => inputRef.current?.click()} className={secondaryButtonClassName} aria-describedby={`study-file-hint pdf-availability${error ? " study-feedback" : ""}`}>
          {selectedFile ? "Reemplazar PDF" : "Elegir PDF"}
        </button>
        {selectedFile ? <button type="button" disabled={disabled} className={secondaryButtonClassName} onClick={() => {
          onChange(null, null); setIsRemoved(true);
          if (inputRef.current) inputRef.current.value = "";
          pickerRef.current?.focus();
        }}>Quitar PDF</button> : null}
      </div>
      <div className="flex flex-col gap-1 border-t border-border pt-3">
        <p id="study-file-hint" className="text-sm text-muted">{STUDY_MESSAGES.pdfFileHint}</p>
        <p id="pdf-availability" className="text-sm text-muted">{STUDY_MESSAGES.pdfNotEnabled}</p>
      </div>
    </section>
  );
}
