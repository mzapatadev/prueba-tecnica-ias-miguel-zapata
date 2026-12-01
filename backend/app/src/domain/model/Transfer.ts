export type TransferStatus = "PENDING" | "APPLIED" | "REJECTED";

export const MIN_AMOUNT = 1000;
export const MAX_DESCRIPTION_LENGTH = 100;

export interface Transfer {
  readonly id: string;
  readonly customerId: string;
  readonly registeredAccountId: string;
  readonly amount: number;
  readonly description: string | null;
  readonly status: TransferStatus;
  readonly createdAt: Date;
  readonly accountingDay: string;
}

export type NewTransfer = Omit<Transfer, "id">;

export interface TransferReceipt {
  readonly id: string;
  readonly status: TransferStatus;
  readonly amount: number;
  readonly accountingDay: string;
  readonly availableQuota: number;
}

// RN-06: una transferencia rechazada libera su monto; las demás lo consumen.
export function consumesQuota(status: TransferStatus): boolean {
  return status !== "REJECTED";
}
