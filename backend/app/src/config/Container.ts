import "reflect-metadata";
import { container, DependencyContainer } from "tsyringe";
import { BankCalendar } from "@gateway/BankCalendar";
import { Clock } from "@gateway/Clock";
import { AccountingDayCalculator } from "@model/AccountingDayCalculator";
import { FixedBankCalendar } from "@adapter/FixedBankCalendar";
import { InMemoryCustomers } from "@adapter/InMemoryCustomers";
import { InMemorySessionStore } from "@adapter/InMemorySessionStore";
import { Connection } from "@adapter/sqlite/Database";
import { loadSeed } from "@adapter/sqlite/Seed";
import { SqliteTransferRepository } from "@adapter/sqlite/SqliteTransferRepository";
import { TOKENS } from "./Tokens";

export interface ExternalDependencies {
  readonly clock: Clock;
  readonly connection: Connection;
  readonly calendar?: BankCalendar;
}

// Composición de dependencias: único lugar que conoce las implementaciones concretas.
export function buildContainer({
  clock,
  connection,
  calendar = new FixedBankCalendar(),
}: ExternalDependencies): DependencyContainer {
  const child = container.createChildContainer();
  const calculator = new AccountingDayCalculator(calendar);
  loadSeed(connection, calculator);
  child.registerInstance(TOKENS.Clock, clock);
  child.registerInstance(TOKENS.AccountingDayCalculator, calculator);
  child.registerInstance(TOKENS.CustomerRepository, new InMemoryCustomers());
  child.registerInstance(TOKENS.SessionStore, new InMemorySessionStore());
  child.registerInstance(TOKENS.TransferRepository, new SqliteTransferRepository(connection));
  return child;
}
