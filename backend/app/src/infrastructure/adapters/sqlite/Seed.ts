import { AccountingDayCalculator } from "@model/AccountingDayCalculator";
import { AccountStatus, AccountType } from "@model/RegisteredAccount";
import { TransferStatus } from "@model/Transfer";
import { Connection } from "./Database";

interface AccountSeed {
  id: string;
  customerId: string;
  alias: string;
  bank: string;
  type: AccountType;
  number: string;
  holder: string;
  status: AccountStatus;
  registeredAt: string;
}

interface TransferSeed {
  n: number;
  accountId: string;
  amount: number;
  createdAt: string;
  status: TransferStatus;
}

// Datos de ejemplo del enunciado (sección 4.1).
const ACCOUNTS: AccountSeed[] = [
  {
    id: "ci_01",
    customerId: "cli_10442",
    alias: "Arriendo",
    bank: "Banco Andino",
    type: "SAVINGS",
    number: "0012004821",
    holder: "Laura Méndez Ríos",
    status: "ACTIVE",
    registeredAt: "2026-10-02T15:20:00Z",
  },
  {
    id: "ci_02",
    customerId: "cli_10442",
    alias: "Mamá",
    bank: "Banco del Valle",
    type: "CHECKING",
    number: "4500091377",
    holder: "Rosa Elena Pardo",
    status: "ACTIVE",
    registeredAt: "2026-11-30T21:05:00Z",
  },
  {
    id: "ci_03",
    customerId: "cli_10442",
    alias: "Taller",
    bank: "Banco Andino",
    type: "SAVINGS",
    number: "0012998310",
    holder: "Autos JR SAS",
    status: "INACTIVE",
    registeredAt: "2025-06-11T13:00:00Z",
  },
  {
    id: "ci_07",
    customerId: "cli_20931",
    alias: "Proveedor empaques",
    bank: "Banco de la Sabana",
    type: "CHECKING",
    number: "7781200456",
    holder: "Empaques del Norte SAS",
    status: "ACTIVE",
    registeredAt: "2024-03-14T14:00:00Z",
  },
];

const SEEDED_TRANSFERS_CUSTOMER = "cli_10442";
const TRANSFERS: TransferSeed[] = [
  { n: 9001, accountId: "ci_01", amount: 3_000_000, createdAt: "2026-12-07T14:05:00Z", status: "APPLIED" },
  { n: 9002, accountId: "ci_02", amount: 4_000_000, createdAt: "2026-12-08T01:10:00Z", status: "APPLIED" },
  { n: 9003, accountId: "ci_01", amount: 2_500_000, createdAt: "2026-12-08T16:30:00Z", status: "PENDING" },
  { n: 9004, accountId: "ci_02", amount: 1_200_000, createdAt: "2026-12-09T13:00:00Z", status: "REJECTED" },
];

// El día contable de cada transferencia histórica se calcula con la misma regla del dominio (RN-02..RN-04).
export function loadSeed(connection: Connection, calculator: AccountingDayCalculator): void {
  const insertAccount = connection.prepare(
    `INSERT OR IGNORE INTO registered_accounts (id, customer_id, alias, bank, type, number, holder, status, registered_at)
     VALUES (@id, @customerId, @alias, @bank, @type, @number, @holder, @status, @registeredAt)`,
  );
  const insertTransfer = connection.prepare(
    `INSERT OR IGNORE INTO transfers (n, customer_id, registered_account_id, amount, description, status, created_at, accounting_day)
     VALUES (@n, @customerId, @accountId, @amount, NULL, @status, @createdAt, @accountingDay)`,
  );
  connection.transaction(() => {
    ACCOUNTS.forEach(account => insertAccount.run(account));
    TRANSFERS.forEach(row =>
      insertTransfer.run({
        ...row,
        customerId: SEEDED_TRANSFERS_CUSTOMER,
        accountingDay: calculator.calculate(new Date(row.createdAt)),
      }),
    );
  })();
}
