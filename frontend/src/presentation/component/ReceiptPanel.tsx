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
    <section aria-labelledby="receipt-title" className="panel">
      <h2 id="receipt-title" ref={headingRef} tabIndex={-1}>
        Transferencia registrada
      </h2>
      <dl className="summary">
        <div>
          <dt>Número</dt>
          <dd>{receipt.id}</dd>
        </div>
        <div>
          <dt>Estado</dt>
          <dd>{receipt.status}</dd>
        </div>
        <div>
          <dt>Monto</dt>
          <dd>{formatPesos(receipt.amount)}</dd>
        </div>
        <div>
          <dt>Día contable</dt>
          <dd>{formatAccountingDay(receipt.accountingDay)}</dd>
        </div>
      </dl>
      <Button type="button" label="Nueva transferencia" onClick={onNewTransfer} />
    </section>
  );
}
