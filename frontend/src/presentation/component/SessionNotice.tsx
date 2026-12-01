import { Button } from "primereact/button";
import { SyntheticEvent, useEffect, useRef } from "react";

interface Props {
  kind: "warning" | "expired";
  onAction: () => void;
}

const CONTENT = {
  warning: {
    icon: "pi pi-clock",
    title: "¿Sigues ahí?",
    text: "Tu sesión está por vencer por inactividad. Extiéndela para no perder lo que llevas.",
    action: "Seguir en sesión",
  },
  expired: {
    icon: "pi pi-lock",
    title: "Tu sesión venció",
    text: "Tu sesión venció por inactividad. Los datos del formulario siguen aquí.",
    action: "Reiniciar sesión",
  },
} as const;

// Diálogo modal (patrón alertdialog de WAI-ARIA APG) con <dialog> nativo y showModal(): el navegador vuelve
// inerte el fondo, lleva el foco a la acción (único control), lo atrapa y lo devuelve al cerrar.
// Esc ejecuta la acción en vez de solo cerrar: la sesión nunca queda sin decidir (WCAG 2.2.1).
export function SessionNotice({ kind, onAction }: Readonly<Props>): JSX.Element {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const content = CONTENT[kind];

  useEffect(() => {
    (dialogRef.current as HTMLDialogElement).showModal();
  }, []);

  const handleCancel = (event: SyntheticEvent<HTMLDialogElement>): void => {
    event.preventDefault();
    onAction();
  };

  return (
    <dialog
      ref={dialogRef}
      role="alertdialog"
      aria-labelledby="session-title"
      aria-describedby="session-text"
      className={`session-dialog session-dialog-${kind}`}
      onCancel={handleCancel}
    >
      <span className="dialog-icon" aria-hidden="true">
        <i className={content.icon} />
      </span>
      <h2 id="session-title">{content.title}</h2>
      <p id="session-text">{content.text}</p>
      <Button type="button" label={content.action} className="btn-primary w-full" onClick={onAction} />
    </dialog>
  );
}
