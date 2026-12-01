import { Button } from "primereact/button";

interface Props {
  message: string;
  onRetry: () => void;
  onDiscard: () => void;
}

// Resultado incierto (sin respuesta, red caída o error 5xx): reintentar reutiliza la misma Idempotency-Key,
// por lo que no puede crear una segunda transferencia.
export function RetryPanel({ message, onRetry, onDiscard }: Readonly<Props>): JSX.Element {
  return (
    <section role="alert" aria-labelledby="retry-title" className="banner banner-warning banner-block">
      <h2 id="retry-title">
        <i className="pi pi-exclamation-triangle" aria-hidden="true" /> No pudimos confirmar tu transferencia
      </h2>
      <p>{message}</p>
      <p>Puedes reintentar con tranquilidad: no se creará una transferencia duplicada.</p>
      <div className="actions">
        <Button type="button" label="Reintentar" icon="pi pi-refresh" className="btn-primary" onClick={onRetry} />
        <Button type="button" label="Cancelar" className="btn-secondary" onClick={onDiscard} />
      </div>
      <p className="hint">Si cancelas, revisa tus movimientos antes de volver a intentarlo.</p>
    </section>
  );
}
