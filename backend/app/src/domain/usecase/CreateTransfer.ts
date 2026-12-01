import { inject, injectable } from "tsyringe";
import { TOKENS } from "@config/Tokens";
import { Clock } from "@gateway/Clock";
import { TransferRepository, TransferTransaction } from "@gateway/TransferRepository";
import { fingerprintOf } from "@helper/fingerprint";
import { AccountingDayCalculator } from "@model/AccountingDayCalculator";
import { Customer } from "@model/Customer";
import { AccountNotFoundError, InactiveAccountError, KeyReusedError } from "@model/errors";
import { assertWithinQuota, calculateAvailableQuota } from "@model/Quota";
import { isActive } from "@model/RegisteredAccount";
import { TransferReceipt } from "@model/Transfer";

export interface CreateTransferCommand {
  readonly customer: Customer;
  readonly idempotencyKey: string;
  readonly registeredAccountId: string;
  readonly amount: number;
  readonly description: string | null;
}

export interface CreateTransferResult {
  readonly receipt: TransferReceipt;
  readonly replayed: boolean;
}

@injectable()
export class CreateTransfer {
  constructor(
    @inject(TOKENS.TransferRepository) private readonly repository: TransferRepository,
    @inject(TOKENS.AccountingDayCalculator) private readonly calculator: AccountingDayCalculator,
    @inject(TOKENS.Clock) private readonly clock: Clock,
  ) {}

  execute(command: CreateTransferCommand): CreateTransferResult {
    const fingerprint = fingerprintOf({
      registeredAccountId: command.registeredAccountId,
      amount: command.amount,
      description: command.description,
    });
    return this.repository.runAtomically(tx => {
      const previous = this.resolveReplay(tx, command, fingerprint);
      if (previous !== undefined) {
        return { receipt: previous, replayed: true };
      }
      return { receipt: this.create(tx, command, fingerprint), replayed: false };
    });
  }

  // RN-08: misma clave + mismo cuerpo -> respuesta original; misma clave + otro cuerpo -> 409.
  // Se evalúa antes que cuenta y cupo para que una repetición nunca falle por su propio efecto.
  private resolveReplay(
    tx: TransferTransaction,
    command: CreateTransferCommand,
    fingerprint: string,
  ): TransferReceipt | undefined {
    const record = tx.findIdempotency(command.customer.id, command.idempotencyKey);
    if (record === undefined) {
      return undefined;
    }
    if (record.fingerprint !== fingerprint) {
      throw new KeyReusedError();
    }
    return record.receipt;
  }

  private create(tx: TransferTransaction, command: CreateTransferCommand, fingerprint: string): TransferReceipt {
    const { customer } = command;
    const account = tx.findCustomerAccount(customer.id, command.registeredAccountId);
    if (account === undefined) {
      throw new AccountNotFoundError();
    }
    if (!isActive(account)) {
      throw new InactiveAccountError();
    }
    const now = this.clock.now();
    const accountingDay = this.calculator.calculate(now);
    const available = calculateAvailableQuota(
      customer.dailyQuota,
      tx.sumActiveAmountForDay(customer.id, accountingDay),
    );
    assertWithinQuota(command.amount, available);

    const saved = tx.insertTransfer({
      customerId: customer.id,
      registeredAccountId: account.id,
      amount: command.amount,
      description: command.description,
      status: "PENDING",
      createdAt: now,
      accountingDay,
    });
    const receipt: TransferReceipt = {
      id: saved.id,
      status: saved.status,
      amount: saved.amount,
      accountingDay,
      availableQuota: available - command.amount,
    };
    tx.saveIdempotency(customer.id, command.idempotencyKey, { fingerprint, receipt }, now);
    return receipt;
  }
}
