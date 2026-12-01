import { vi } from "vitest";
import { TransferGateway } from "@gateway/TransferGateway";
import { AccountsOverview, TransferReceipt } from "@model/transfers";

export const OVERVIEW: AccountsOverview = {
  accountingDay: "2026-12-09",
  dailyQuota: 10_000_000,
  availableQuota: 3_500_000,
  accounts: [
    {
      id: "ci_01",
      alias: "Arriendo",
      bank: "Banco Andino",
      type: "AHORROS",
      maskedNumber: "XXXXXX4821",
      holder: "Laura",
    },
    {
      id: "ci_02",
      alias: "Mamá",
      bank: "Banco del Valle",
      type: "CORRIENTE",
      maskedNumber: "XXXXXX1377",
      holder: "Rosa",
    },
  ],
};

export const RECEIPT: TransferReceipt = {
  id: "tr_9005",
  status: "PENDIENTE",
  amount: 850_000,
  accountingDay: "2026-12-09",
  availableQuota: 2_650_000,
};

export interface FakeGateway extends TransferGateway {
  getAccounts: ReturnType<typeof vi.fn>;
  createTransfer: ReturnType<typeof vi.fn>;
}

export function fakeGateway(): FakeGateway {
  return {
    getAccounts: vi.fn().mockResolvedValue(OVERVIEW),
    createTransfer: vi.fn().mockResolvedValue(RECEIPT),
  };
}
