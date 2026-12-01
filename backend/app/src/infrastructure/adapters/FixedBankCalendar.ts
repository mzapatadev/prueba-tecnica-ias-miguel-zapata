import { BankCalendar } from "@gateway/BankCalendar";

// Festivos del calendario del banco (enunciado 4.1). Debe actualizarse cada año (ver RIESGOS.md).
export const BANK_HOLIDAYS: readonly string[] = ["2026-11-16", "2026-12-08", "2026-12-25", "2027-01-01", "2027-01-11"];

export class FixedBankCalendar implements BankCalendar {
  private readonly holidays: ReadonlySet<string>;

  constructor(holidays: readonly string[] = BANK_HOLIDAYS) {
    this.holidays = new Set(holidays);
  }

  isHoliday(date: string): boolean {
    return this.holidays.has(date);
  }
}
