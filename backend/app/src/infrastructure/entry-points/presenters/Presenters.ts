import { AccountsSummary } from "@use-case/GetRegisteredAccounts";
import { AccountType, maskNumber } from "@model/RegisteredAccount";
import { TransferReceipt, TransferStatus } from "@model/Transfer";

// Traducción del modelo interno (inglés) al contrato HTTP del enunciado (español).
const STATUS_TO_WIRE: Readonly<Record<TransferStatus, string>> = {
  PENDING: "PENDIENTE",
  APPLIED: "APLICADA",
  REJECTED: "RECHAZADA",
};
const TYPE_TO_WIRE: Readonly<Record<AccountType, string>> = { SAVINGS: "AHORROS", CHECKING: "CORRIENTE" };

export function presentAccounts(summary: AccountsSummary): object {
  return {
    diaContable: summary.accountingDay,
    cupoDiario: summary.dailyQuota,
    cupoDisponible: summary.availableQuota,
    cuentas: summary.accounts.map(account => ({
      id: account.id,
      alias: account.alias,
      banco: account.bank,
      tipo: TYPE_TO_WIRE[account.type],
      numeroEnmascarado: maskNumber(account.number),
      titular: account.holder,
    })),
  };
}

export function presentReceipt(receipt: TransferReceipt): object {
  return {
    id: receipt.id,
    estado: STATUS_TO_WIRE[receipt.status],
    monto: receipt.amount,
    diaContable: receipt.accountingDay,
    cupoDisponible: receipt.availableQuota,
  };
}
