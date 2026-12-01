import { Button } from "primereact/button";
import { useEffect, useRef } from "react";
import { TransferReceipt } from "@model/transfers";
import { formatAccountingDay, formatPesos } from "@utils/format";

interface Props {
  receipt: TransferReceipt;
  onNewTransfer: () => void;
}

export function ReceiptPanel({ receipt, onNewTransfer }: Readonly<Props>): JSX.Element {
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <section aria-labelledby="receipt-title" className="card receipt">
      <span className="receipt-icon" aria-hidden="true">
        <i className="pi pi-check" />
      </span>
      <h2 id="receipt-title" ref={headingRef} tabIndex={-1}>
        Transferencia registrada
      </h2>
      <p className="receipt-amount">{formatPesos(receipt.amount)}</p>
      <dl className="receipt-details">
        <div>
          <dt>Número</dt>
          <dd>{receipt.id}</dd>
        </div>
        <div>
          <dt>Estado</dt>
          <dd>
            <span className="status-chip">{receipt.status}</span>
          </dd>
        </div>
        <div>
          <dt>Día contable</dt>
          <dd>{formatAccountingDay(receipt.accountingDay)}</dd>
        </div>
        <div>
          <dt>Cupo disponible</dt>
          <dd>{formatPesos(receipt.availableQuota)}</dd>
        </div>
      </dl>
      <Button
        type="button"
        label="Nueva transferencia"
        icon="pi pi-plus"
        className="btn-secondary w-full"
        onClick={onNewTransfer}
      />
    </section>
  );
}
