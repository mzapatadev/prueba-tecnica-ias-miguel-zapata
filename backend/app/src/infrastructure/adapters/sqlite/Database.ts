import Database from "better-sqlite3";

export type Connection = Database.Database;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS registered_accounts (
  id TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL,
  alias TEXT NOT NULL,
  bank TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('SAVINGS', 'CHECKING')),
  number TEXT NOT NULL,
  holder TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('ACTIVE', 'INACTIVE')),
  registered_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_accounts_customer_status ON registered_accounts (customer_id, status);

CREATE TABLE IF NOT EXISTS transfers (
  n INTEGER PRIMARY KEY AUTOINCREMENT,
  customer_id TEXT NOT NULL,
  registered_account_id TEXT NOT NULL REFERENCES registered_accounts (id),
  amount INTEGER NOT NULL CHECK (amount >= 1000),
  description TEXT,
  status TEXT NOT NULL CHECK (status IN ('PENDING', 'APPLIED', 'REJECTED')),
  created_at TEXT NOT NULL,
  accounting_day TEXT NOT NULL
);
-- Índice cubriente: el cupo se calcula sin tocar la tabla y sin recorrer el histórico del cliente.
CREATE INDEX IF NOT EXISTS ix_transfers_quota ON transfers (customer_id, accounting_day, status, amount);

CREATE TABLE IF NOT EXISTS idempotency (
  customer_id TEXT NOT NULL,
  key TEXT NOT NULL,
  fingerprint TEXT NOT NULL,
  receipt TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (customer_id, key)
) WITHOUT ROWID;
`;

export function openDatabase(path: string): Connection {
  const connection = new Database(path);
  connection.pragma("journal_mode = WAL");
  connection.pragma("foreign_keys = ON");
  connection.exec(SCHEMA);
  return connection;
}
