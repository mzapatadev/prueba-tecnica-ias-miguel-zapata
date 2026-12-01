import { NewTransfer, Transfer, TransferReceipt } from "@model/Transfer";
import { RegisteredAccount } from "@model/RegisteredAccount";

export interface IdempotencyRecord {
  readonly fingerprint: string;
  readonly receipt: TransferReceipt;
}

// Operaciones que deben ocurrir dentro de una misma transacción (RN-07, RN-08).
export interface TransferTransaction {
  findIdempotency(customerId: string, key: string): IdempotencyRecord | undefined;
  findCustomerAccount(customerId: string, accountId: string): RegisteredAccount | undefined;
  listActiveAccounts(customerId: string): RegisteredAccount[];
  sumActiveAmountForDay(customerId: string, accountingDay: string): number;
  insertTransfer(transfer: NewTransfer): Transfer;
  saveIdempotency(customerId: string, key: string, record: IdempotencyRecord, createdAt: Date): void;
}

export interface TransferRepository {
  // El trabajo es síncrono a propósito: SQLite (un solo escritor) serializa la transacción completa.
  runAtomically<T>(work: (tx: TransferTransaction) => T): T;
}
