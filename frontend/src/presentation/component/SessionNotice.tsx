import { Button } from "primereact/button";

interface Props {
  kind: "warning" | "expired";
  onAction: () => void;
}

export function SessionNotice({ kind, onAction }: Readonly<Props>): JSX.Element {
  if (kind === "warning") {
    return (
      <section role="alert" className="panel panel-warning">
        <p>Tu sesión está por vencer por inactividad. Si quieres seguir, extiéndela.</p>
        <Button type="button" label="Seguir en sesión" onClick={onAction} />
      </section>
    );
  }
  return (
    <section role="alert" className="panel panel-error">
      <p>Tu sesión venció por inactividad. Los datos del formulario siguen aquí.</p>
      <Button type="button" label="Reiniciar sesión" onClick={onAction} />
    </section>
  );
}
