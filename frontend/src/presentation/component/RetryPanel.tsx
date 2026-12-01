import { Button } from "primereact/button";

interface Props {
  message: string;
  busy: boolean;
  onRetry: () => void;
  onDiscard: () => void;
}

// Resultado incierto (sin respuesta, red caída o error 5xx): reintentar reutiliza la misma Idempotency-Key,
// por lo que no puede crear una segunda transferencia.
export function RetryPanel({ message, busy, onRetry, onDiscard }: Readonly<Props>): JSX.Element {
  return (
    <section role="alert" className="panel panel-warning">
      <h2>No pudimos confirmar tu transferencia</h2>
      <p>{message}</p>
      <p>Puedes reintentar con tranquilidad: no se creará una transferencia duplicada.</p>
      <div className="actions">
        <Button
          type="button"
          label={busy ? "Reintentando..." : "Reintentar"}
          loading={busy}
          disabled={busy}
          onClick={onRetry}
        />
        <Button type="button" label="Cancelar" severity="secondary" outlined disabled={busy} onClick={onDiscard} />
      </div>
      <p className="hint">Si cancelas, revisa tus movimientos antes de volver a intentarlo.</p>
    </section>
  );
}
