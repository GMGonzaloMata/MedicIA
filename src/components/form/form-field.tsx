"use client";

import { useState, type HTMLInputAutoCompleteAttribute, type HTMLInputTypeAttribute } from "react";

interface FormFieldProps {
  id: string;
  name: string;
  label: string;
  type?: Extract<HTMLInputTypeAttribute, "text" | "email" | "password">;
  autoComplete?: HTMLInputAutoCompleteAttribute;
  inputMode?: "text" | "email" | "numeric";
  defaultValue?: string;
  hint?: string;
  errors?: string[];
  maxLength?: number;
  isRequired?: boolean;
  isReadOnly?: boolean;
}

function ErrorIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" className="mt-0.5 size-4 shrink-0" fill="currentColor">
      <path d="M10 1.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17Zm-.75 4.25a.75.75 0 0 1 1.5 0v5a.75.75 0 0 1-1.5 0v-5ZM10 14a1 1 0 1 1 0 2 1 1 0 0 1 0-2Z" />
    </svg>
  );
}

function EyeIcon({ crossed }: { crossed: boolean }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
      {crossed ? <path d="M4 4l16 16" /> : null}
    </svg>
  );
}

// Campo con etiqueta, ayuda y error. El error se comunica con ícono y texto, no solo con color,
// y queda asociado al campo para los lectores de pantalla.
export function FormField({
  id,
  name,
  label,
  type = "text",
  autoComplete,
  inputMode,
  defaultValue,
  hint,
  errors,
  maxLength,
  isRequired = true,
  isReadOnly = false,
}: FormFieldProps) {
  const [isVisible, setIsVisible] = useState(false);
  const isPassword = type === "password";
  const hasErrors = errors !== undefined && errors.length > 0;
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint ? hintId : null, hasErrors ? errorId : null].filter(Boolean).join(" ");

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="font-label text-sm font-medium text-foreground">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          name={name}
          type={isPassword && isVisible ? "text" : type}
          autoComplete={autoComplete}
          inputMode={inputMode}
          defaultValue={defaultValue}
          maxLength={maxLength}
          required={isRequired}
          readOnly={isReadOnly}
          aria-invalid={hasErrors || undefined}
          aria-describedby={describedBy || undefined}
          data-password-input={isPassword ? "" : undefined}
          className={`min-h-11 w-full rounded-control border border-input-border bg-card px-3 text-base text-foreground outline-offset-2 read-only:bg-elevated focus-visible:outline-2 focus-visible:outline-ring aria-[invalid=true]:border-danger${isPassword ? " pr-12" : ""}`}
        />
        {isPassword ? (
          <button
            type="button"
            onClick={() => setIsVisible((visible) => !visible)}
            aria-label={isVisible ? "Ocultar contraseña" : "Mostrar contraseña"}
            aria-pressed={isVisible}
            className="absolute inset-y-0 right-0 flex min-w-11 items-center justify-center rounded-control text-muted outline-offset-2 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
          >
            <EyeIcon crossed={isVisible} />
          </button>
        ) : null}
      </div>
      {hint ? (
        <p id={hintId} className="text-sm text-muted">
          {hint}
        </p>
      ) : null}
      {hasErrors ? (
        <p id={errorId} className="flex items-start gap-1.5 text-sm text-danger">
          <ErrorIcon />
          <span>{errors.join(" ")}</span>
        </p>
      ) : null}
    </div>
  );
}
