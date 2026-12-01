import { Button } from "primereact/button";

interface Props {
  kind: "warning" | "expired";
  onAction: () => void;
}

const CONTENT = {
  warning: {
    className: "banner banner-warning banner-block",
    icon: "pi pi-clock",
    text: "Tu sesión está por vencer por inactividad. Si quieres seguir, extiéndela.",
    action: "Seguir en sesión",
  },
  expired: {
    className: "banner banner-error banner-block",
    icon: "pi pi-lock",
    text: "Tu sesión venció por inactividad. Los datos del formulario siguen aquí.",
    action: "Reiniciar sesión",
  },
} as const;

// WCAG 2.2.1: aviso antes del vencimiento con una acción simple para extender la sesión.
export function SessionNotice({ kind, onAction }: Readonly<Props>): JSX.Element {
  const content = CONTENT[kind];
  return (
    <section role="alert" className={content.className}>
      <p>
        <i className={content.icon} aria-hidden="true" /> {content.text}
      </p>
      <Button type="button" label={content.action} className="btn-primary" onClick={onAction} />
    </section>
  );
}
