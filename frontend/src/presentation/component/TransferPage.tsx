import { Button } from "primereact/button";
import { ProgressSpinner } from "primereact/progressspinner";
import { TransferGateway } from "@gateway/TransferGateway";
import { useSessionWarning } from "@hooks/useSessionWarning";
import { overviewData, useTransferScreen } from "@hooks/useTransferScreen";
import { OverviewPanel } from "./OverviewPanel";
import { ReceiptPanel } from "./ReceiptPanel";
import { RetryPanel } from "./RetryPanel";
import { SessionNotice } from "./SessionNotice";
import { TransferForm } from "./TransferForm";

interface Props {
  gateway: TransferGateway;
  token: string;
  onLogout: () => void;
  onInvalidToken: () => void;
}

export function TransferPage({ gateway, token, onLogout, onInvalidToken }: Readonly<Props>): JSX.Element {
  const screen = useTransferScreen(gateway, token, onInvalidToken);
  const { overview, submission } = screen;
  const warn = useSessionWarning(screen.lastActivityAt, overview.status === "ready");
  const data = overviewData(overview);
  const failure = submission.status === "failed" ? submission.failure : null;
  const hasAccounts = data !== null && data.accounts.length > 0;

  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Transferir a cuenta inscrita</h1>
          <p className="lead">A cuentas de otros bancos. Se liquidan por ACH en el día contable indicado.</p>
        </div>
        {/* Cierre solo en el cliente: descarta el token de memoria (no hay endpoint de cierre en el contrato). */}
        <Button
          type="button"
          label="Cerrar sesión"
          icon="pi pi-sign-out"
          className="btn-secondary"
          onClick={onLogout}
        />
      </div>
      {overview.status === "expired" && <SessionNotice kind="expired" onAction={() => void screen.refresh()} />}
      {warn && overview.status === "ready" && <SessionNotice kind="warning" onAction={() => void screen.refresh()} />}
      {overview.status === "loading" && (
        <div role="status" className="card loading">
          <ProgressSpinner aria-label="Cargando tus cuentas" style={{ width: "2rem", height: "2rem" }} />
          <span>Cargando tus cuentas...</span>
        </div>
      )}
      {overview.status === "error" && (
        <section role="alert" className="banner banner-error banner-block">
          <p>{overview.message}</p>
          <Button type="button" label="Reintentar" className="btn-primary" onClick={() => void screen.refresh()} />
        </section>
      )}
      {data !== null && (
        <div className="layout-grid">
          <OverviewPanel overview={data} />
          <div className="layout-main">
            {!hasAccounts && (
              <p role="status" className="card empty">
                <i className="pi pi-inbox" aria-hidden="true" /> No tienes cuentas inscritas activas. Inscribe una
                cuenta para poder transferir.
              </p>
            )}
            {hasAccounts && submission.status === "success" && (
              <ReceiptPanel receipt={submission.receipt} onNewTransfer={screen.startOver} />
            )}
            {hasAccounts && submission.status !== "success" && (
              <TransferForm
                overview={data}
                locked={failure?.isAmbiguous === true}
                submitting={submission.status === "submitting"}
                failure={failure}
                onSubmit={screen.submit}
              />
            )}
            {failure?.isAmbiguous === true && (
              <RetryPanel
                message={failure.message}
                onRetry={() => void screen.retry()}
                onDiscard={screen.discardFailure}
              />
            )}
          </div>
        </div>
      )}
    </>
  );
}
