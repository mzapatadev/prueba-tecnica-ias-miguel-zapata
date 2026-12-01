import { AccountingDayCalculator } from "@model/AccountingDayCalculator";
import { InvalidCalendarError } from "@model/errors";
import { FixedBankCalendar } from "@adapter/FixedBankCalendar";

const calculator = new AccountingDayCalculator(new FixedBankCalendar());

describe("AccountingDayCalculator (RN-02, RN-03, RN-04)", () => {
  it.each([
    ["should assign the same business day when created before the cut", "2026-12-07T14:05:00Z", "2026-12-07"],
    ["should assign the same day one minute before the cut (19:59 Colombia)", "2026-12-08T00:59:00Z", "2026-12-07"],
    [
      "should assign the next business day when created exactly at the cut (20:00)",
      "2026-12-08T01:00:00Z",
      "2026-12-09",
    ],
    ["should skip a holiday when created after the cut (tr_9002)", "2026-12-08T01:10:00Z", "2026-12-09"],
    ["should assign the next business day when created on a holiday (tr_9003)", "2026-12-08T16:30:00Z", "2026-12-09"],
    ["should assign Monday when created on Saturday", "2026-12-12T15:00:00Z", "2026-12-14"],
    ["should assign Monday when created on Sunday", "2026-12-13T15:00:00Z", "2026-12-14"],
    ["should assign Monday when created on Friday after the cut", "2026-12-12T01:30:00Z", "2026-12-14"],
    ["should use the Colombia date, not the UTC date, at 00:30 UTC", "2026-12-10T00:30:00Z", "2026-12-09"],
    ["should skip holiday plus weekend after the cut (24-dic -> 28-dic)", "2026-12-25T02:00:00Z", "2026-12-28"],
    ["should cross the year over a holiday after the cut (31-dic -> 4-ene)", "2027-01-01T02:00:00Z", "2027-01-04"],
  ])("%s", (_name, instant, expected) => {
    expect(calculator.calculate(new Date(instant))).toBe(expected);
  });

  it("should fail with InvalidCalendarError when the calendar has no business day nearby", () => {
    const allHolidays = new AccountingDayCalculator({ isHoliday: () => true });
    expect(() => allHolidays.calculate(new Date("2026-12-09T15:00:00Z"))).toThrow(InvalidCalendarError);
  });
});
