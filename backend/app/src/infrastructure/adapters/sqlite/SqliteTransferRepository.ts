import { IdempotencyRecord, TransferRepository, TransferTransaction } from "@gateway/TransferRepository";
import { AccountStatus, AccountType, RegisteredAccount } from "@model/RegisteredAccount";
import { NewTransfer, Transfer, TransferReceipt } from "@model/Transfer";
import { Connection } from "./Database";

interface AccountRow {
  id: string;
  customer_id: string;
  alias: string;
  bank: string;
  type: AccountType;
  number: string;
  holder: string;
  status: AccountStatus;
  registered_at: string;
}

interface IdempotencyRow {
  fingerprint: string;
  receipt: string;
}

interface SumRow {
  total: number;
}

const ID_PREFIX = "tr_";

function toAccount(row: AccountRow): RegisteredAccount {
  return {
    id: row.id,
    customerId: row.customer_id,
    alias: row.alias,
    bank: row.bank,
    type: row.type,
    number: row.number,
    holder: row.holder,
    status: row.status,
    registeredAt: new Date(row.registered_at),
  };
}

export class SqliteTransferRepository implements TransferRepository {
  private readonly tx: TransferTransaction;

  constructor(private readonly connection: Connection) {
    this.tx = buildTransaction(connection);
  }

  runAtomically<T>(work: (tx: TransferTransaction) => T): T {
    // BEGIN IMMEDIATE toma el bloqueo de escritura al inicio: la verificación de cupo y el insert
    // no pueden intercalarse con otra solicitud (RN-07).
    return this.connection.transaction(() => work(this.tx)).immediate();
  }
}

function buildTransaction(connection: Connection): TransferTransaction {
  const selectIdempotency = connection.prepare<[string, string], IdempotencyRow>(
    "SELECT fingerprint, receipt FROM idempotency WHERE customer_id = ? AND key = ?",
  );
  const selectAccount = connection.prepare<[string, string], AccountRow>(
    "SELECT * FROM registered_accounts WHERE id = ? AND customer_id = ?",
  );
  const selectActiveAccounts = connection.prepare<[string], AccountRow>(
    "SELECT * FROM registered_accounts WHERE customer_id = ? AND status = 'ACTIVE' ORDER BY alias",
  );
  const sumActive = connection.prepare<[string, string], SumRow>(
    `SELECT COALESCE(SUM(amount), 0) AS total FROM transfers
     WHERE customer_id = ? AND accounting_day = ? AND status <> 'REJECTED'`,
  );
  const insertTransfer = connection.prepare(
    `INSERT INTO transfers (customer_id, registered_account_id, amount, description, status, created_at, accounting_day)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  );
  const insertIdempotency = connection.prepare(
    "INSERT INTO idempotency (customer_id, key, fingerprint, receipt, created_at) VALUES (?, ?, ?, ?, ?)",
  );

  return {
    findIdempotency(customerId: string, key: string): IdempotencyRecord | undefined {
      const row = selectIdempotency.get(customerId, key);
      if (row === undefined) {
        return undefined;
      }
      return { fingerprint: row.fingerprint, receipt: JSON.parse(row.receipt) as TransferReceipt };
    },
    findCustomerAccount(customerId: string, accountId: string): RegisteredAccount | undefined {
      const row = selectAccount.get(accountId, customerId);
      return row === undefined ? undefined : toAccount(row);
    },
    listActiveAccounts(customerId: string): RegisteredAccount[] {
      return selectActiveAccounts.all(customerId).map(toAccount);
    },
    sumActiveAmountForDay(customerId: string, accountingDay: string): number {
      // COALESCE garantiza exactamente una fila, también cuando el cliente no tiene transferencias ese día.
      const [row] = sumActive.all(customerId, accountingDay);
      return row.total;
    },
    insertTransfer(transfer: NewTransfer): Transfer {
      const result = insertTransfer.run(
        transfer.customerId,
        transfer.registeredAccountId,
        transfer.amount,
        transfer.description,
        transfer.status,
        transfer.createdAt.toISOString(),
        transfer.accountingDay,
      );
      return { ...transfer, id: `${ID_PREFIX}${String(result.lastInsertRowid)}` };
    },
    saveIdempotency(customerId: string, key: string, record: IdempotencyRecord, createdAt: Date): void {
      insertIdempotency.run(
        customerId,
        key,
        record.fingerprint,
        JSON.stringify(record.receipt),
        createdAt.toISOString(),
      );
    },
  };
}
