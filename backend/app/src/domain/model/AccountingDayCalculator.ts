import { BankCalendar } from "@gateway/BankCalendar";
import { InvalidCalendarError } from "@model/errors";

const MS_PER_HOUR = 3_600_000;
const HOURS_PER_DAY = 24;
const MS_PER_DAY = HOURS_PER_DAY * MS_PER_HOUR;
const COLOMBIA_OFFSET_HOURS = -5;
const CUTOFF_HOUR = 20;
const SATURDAY = 6;
const SUNDAY = 0;
const MAX_SEARCH_DAYS = 15;
const ISO_DATE_LENGTH = 10;

export class AccountingDayCalculator {
  constructor(private readonly calendar: BankCalendar) {}

  // RN-02, RN-03, RN-04: antes del corte de un día hábil -> ese día; en el corte, después, o en
  // un día no hábil -> siguiente día hábil. La evaluación es en hora de Colombia (UTC-5, sin horario de verano).
  calculate(instant: Date): string {
    const local = new Date(instant.getTime() + COLOMBIA_OFFSET_HOURS * MS_PER_HOUR);
    const date = local.toISOString().slice(0, ISO_DATE_LENGTH);
    if (this.isBusinessDay(date) && local.getUTCHours() < CUTOFF_HOUR) {
      return date;
    }
    return this.nextBusinessDay(date);
  }

  private isBusinessDay(date: string): boolean {
    const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
    return weekday !== SATURDAY && weekday !== SUNDAY && !this.calendar.isHoliday(date);
  }

  private nextBusinessDay(date: string): string {
    let candidate = date;
    for (let attempt = 0; attempt < MAX_SEARCH_DAYS; attempt++) {
      candidate = addOneDay(candidate);
      if (this.isBusinessDay(candidate)) {
        return candidate;
      }
    }
    throw new InvalidCalendarError();
  }
}

function addOneDay(date: string): string {
  return new Date(new Date(`${date}T00:00:00Z`).getTime() + MS_PER_DAY).toISOString().slice(0, ISO_DATE_LENGTH);
}
