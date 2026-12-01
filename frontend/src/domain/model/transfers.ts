export interface RegisteredAccount {
  readonly id: string;
  readonly alias: string;
  readonly bank: string;
  readonly type: string;
  readonly maskedNumber: string;
  readonly holder: string;
}

export interface AccountsOverview {
  readonly accountingDay: string;
  readonly dailyQuota: number;
  readonly availableQuota: number;
  readonly accounts: RegisteredAccount[];
}

export interface TransferInput {
  readonly registeredAccountId: string;
  readonly amount: number;
  readonly description: string;
}

export interface TransferReceipt {
  readonly id: string;
  readonly status: string;
  readonly amount: number;
  readonly accountingDay: string;
  readonly availableQuota: number;
}

// Reglas compartidas con el servidor (enunciado 5.1): se mantienen en un solo lugar del cliente.
export const MIN_AMOUNT = 1000;
export const MAX_DESCRIPTION_LENGTH = 100;
