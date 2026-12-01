import { AccountsOverview, TransferInput, TransferReceipt } from "@model/transfers";

export interface TransferGateway {
  getAccounts(token: string): Promise<AccountsOverview>;
  createTransfer(token: string, idempotencyKey: string, input: TransferInput): Promise<TransferReceipt>;
}
