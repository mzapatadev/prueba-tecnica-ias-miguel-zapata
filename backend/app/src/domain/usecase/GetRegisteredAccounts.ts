import { inject, injectable } from "tsyringe";
import { TOKENS } from "@config/Tokens";
import { Clock } from "@gateway/Clock";
import { TransferRepository } from "@gateway/TransferRepository";
import { AccountingDayCalculator } from "@model/AccountingDayCalculator";
import { Customer } from "@model/Customer";
import { RegisteredAccount } from "@model/RegisteredAccount";
import { calculateAvailableQuota } from "@model/Quota";

export interface AccountsSummary {
  readonly accountingDay: string;
  readonly dailyQuota: number;
  readonly availableQuota: number;
  readonly accounts: RegisteredAccount[];
}

@injectable()
export class GetRegisteredAccounts {
  constructor(
    @inject(TOKENS.TransferRepository) private readonly repository: TransferRepository,
    @inject(TOKENS.AccountingDayCalculator) private readonly calculator: AccountingDayCalculator,
    @inject(TOKENS.Clock) private readonly clock: Clock,
  ) {}

  // RN-09: solo cuentas activas del cliente. El enmascarado (RN-12) lo aplica el presentador de salida.
  execute(customer: Customer): AccountsSummary {
    const accountingDay = this.calculator.calculate(this.clock.now());
    return this.repository.runAtomically(tx => ({
      accountingDay,
      dailyQuota: customer.dailyQuota,
      availableQuota: calculateAvailableQuota(
        customer.dailyQuota,
        tx.sumActiveAmountForDay(customer.id, accountingDay),
      ),
      accounts: tx.listActiveAccounts(customer.id),
    }));
  }
}
