import { Customer } from "@model/Customer";

export interface CustomerRepository {
  findByToken(token: string): Customer | undefined;
}
