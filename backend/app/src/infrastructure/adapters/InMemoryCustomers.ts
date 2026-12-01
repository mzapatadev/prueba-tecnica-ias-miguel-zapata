import { CustomerRepository } from "@gateway/CustomerRepository";
import { Customer } from "@model/Customer";

const INDIVIDUAL_QUOTA = 10_000_000;
const ENTERPRISE_QUOTA = 300_000_000;

// Autenticación simulada: tokens fijos del enunciado (4.1). En producción los emitiría el proveedor de identidad.
const CUSTOMERS_BY_TOKEN: ReadonlyMap<string, Customer> = new Map<string, Customer>([
  ["tok-pruebas-10442", { id: "cli_10442", segment: "individual", dailyQuota: INDIVIDUAL_QUOTA }],
  ["tok-pruebas-20931", { id: "cli_20931", segment: "enterprise", dailyQuota: ENTERPRISE_QUOTA }],
  ["tok-pruebas-31007", { id: "cli_31007", segment: "enterprise", dailyQuota: ENTERPRISE_QUOTA }],
]);

export class InMemoryCustomers implements CustomerRepository {
  findByToken(token: string): Customer | undefined {
    return CUSTOMERS_BY_TOKEN.get(token);
  }
}
