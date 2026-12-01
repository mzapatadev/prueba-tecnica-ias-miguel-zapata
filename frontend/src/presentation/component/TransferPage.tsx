import { ProgressSpinner } from "primereact/progressspinner";
import { Button } from "primereact/button";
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
}

export function TransferPage({ gateway, token }: Readonly<Props>): JSX.Element {
  const screen = useTransferScreen(gateway, token);
  const { overview, submission } = screen;
  const warn = useSessionWarning(screen.lastActivityAt, overview.status === "ready");
  const data = overviewData(overview);
  const failure = submission.status === "failed" ? submission.failure : null;
  const ambiguous = failure !== null && failure.isAmbiguous;

  return (
    <main className="page">
      <h1>Transferir a cuenta inscrita</h1>
      {overview.status === "expired" && <SessionNotice kind="expired" onAction={() => void screen.refresh()} />}
      {warn && overview.status === "ready" && <SessionNotice kind="warning" onAction={() => void screen.refresh()} />}
      {overview.status === "loading" && (
        <div role="status" className="loading">
          <ProgressSpinner aria-label="Cargando tus cuentas" style={{ width: "2rem", height: "2rem" }} />
          <span>Cargando tus cuentas...</span>
        </div>
      )}
      {overview.status === "error" && (
        <section role="alert" className="panel panel-error">
          <p>{overview.message}</p>
          <Button type="button" label="Reintentar" onClick={() => void screen.refresh()} />
        </section>
      )}
      {data !== null && (
        <>
          <OverviewPanel overview={data} />
          {data.accounts.length === 0 ? (
            <p role="status" className="panel">
              No tienes cuentas inscritas activas. Inscribe una cuenta para poder transferir.
            </p>
          ) : (
            <>
              {submission.status === "success" ? (
                <ReceiptPanel receipt={submission.receipt} onNewTransfer={screen.startOver} />
              ) : (
                <TransferForm
                  overview={data}
                  locked={ambiguous}
                  submitting={submission.status === "submitting"}
                  failure={failure}
                  onSubmit={screen.submit}
                />
              )}
              {failure?.isAmbiguous === true && (
                <RetryPanel
                  message={failure.message}
                  busy={submission.status === "submitting"}
                  onRetry={() => void screen.retry()}
                  onDiscard={screen.discardFailure}
                />
              )}
            </>
          )}
        </>
      )}
    </main>
  );
}
