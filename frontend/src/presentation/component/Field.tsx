import { ReactNode } from "react";

export interface FieldAria {
  id: string;
  "aria-invalid": boolean;
  "aria-describedby": string | undefined;
  "aria-required": boolean;
}

interface Props {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  required?: boolean;
  children: (aria: FieldAria) => ReactNode;
}

// Etiqueta asociada, ayuda y error enlazados con aria-describedby (WCAG 1.3.1, 3.3.1, 3.3.2).
export function Field({ id, label, hint, error, required = false, children }: Readonly<Props>): JSX.Element {
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint === undefined ? null : hintId, error === undefined ? null : errorId]
    .filter(Boolean)
    .join(" ");
  return (
    <div className="field">
      <label htmlFor={id}>
        {label}
        {required && <span aria-hidden="true"> *</span>}
      </label>
      {children({
        id,
        "aria-invalid": error !== undefined,
        "aria-describedby": describedBy === "" ? undefined : describedBy,
        "aria-required": required,
      })}
      {hint !== undefined && (
        <small id={hintId} className="hint">
          {hint}
        </small>
      )}
      {error !== undefined && (
        <small id={errorId} role="alert" className="error-text">
          {error}
        </small>
      )}
    </div>
  );
}
