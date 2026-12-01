export type AccountStatus = "ACTIVE" | "INACTIVE";
export type AccountType = "SAVINGS" | "CHECKING";

export interface RegisteredAccount {
  readonly id: string;
  readonly customerId: string;
  readonly alias: string;
  readonly bank: string;
  readonly type: AccountType;
  readonly number: string;
  readonly holder: string;
  readonly status: AccountStatus;
  readonly registeredAt: Date;
}

const VISIBLE_DIGITS = 4;
const MASK_CHAR = "X";

export function isActive(account: RegisteredAccount): boolean {
  return account.status === "ACTIVE";
}

// RN-12: el número completo nunca sale del servidor; solo los 4 últimos dígitos.
export function maskNumber(number: string): string {
  return MASK_CHAR.repeat(Math.max(number.length - VISIBLE_DIGITS, 0)) + number.slice(-VISIBLE_DIGITS);
}
