import { inject, injectable } from "tsyringe";
import { TOKENS } from "@config/Tokens";
import { Clock } from "@gateway/Clock";
import { CustomerRepository } from "@gateway/CustomerRepository";
import { SessionStore } from "@gateway/SessionStore";
import { Customer } from "@model/Customer";
import { UnauthenticatedError } from "@model/errors";

const INACTIVITY_MINUTES = 5;
const SECONDS_PER_MINUTE = 60;
const MS_PER_SECOND = 1000;
export const MAX_INACTIVITY_MS = INACTIVITY_MINUTES * SECONDS_PER_MINUTE * MS_PER_SECOND;

@injectable()
export class AuthenticateRequest {
  constructor(
    @inject(TOKENS.CustomerRepository) private readonly customers: CustomerRepository,
    @inject(TOKENS.SessionStore) private readonly sessions: SessionStore,
    @inject(TOKENS.Clock) private readonly clock: Clock,
  ) {}

  // RN-01: el cliente sale del token. RN-13: la sesión vence al superar 5 min de inactividad (estrictamente más).
  execute(token: string | undefined): Customer {
    const customer = token === undefined ? undefined : this.customers.findByToken(token);
    if (token === undefined || customer === undefined) {
      throw new UnauthenticatedError();
    }
    const now = this.clock.now();
    const last = this.sessions.lastActivity(token);
    if (last !== undefined && now.getTime() - last.getTime() > MAX_INACTIVITY_MS) {
      this.sessions.close(token);
      throw new UnauthenticatedError("Sesión vencida por inactividad");
    }
    this.sessions.recordActivity(token, now);
    return customer;
  }
}
