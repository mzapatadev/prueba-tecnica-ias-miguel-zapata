import { QuotaExceededError } from "@model/errors";
import { assertWithinQuota, calculateAvailableQuota } from "@model/Quota";
import { maskNumber } from "@model/RegisteredAccount";
import { consumesQuota } from "@model/Transfer";

describe("domain model", () => {
  it("RN-12 should keep only the last 4 digits visible when masking an account number", () => {
    expect(maskNumber("0012004821")).toBe("XXXXXX4821");
  });

  it("RN-12 should not fail when the number has 4 digits or fewer", () => {
    expect(maskNumber("123")).toBe("123");
  });

  it.each([
    ["PENDING", true],
    ["APPLIED", true],
    ["REJECTED", false],
  ] as const)("RN-06 should say %s consumesQuota=%s", (status, expected) => {
    expect(consumesQuota(status)).toBe(expected);
  });

  it("RN-05 should never return a negative available quota", () => {
    expect(calculateAvailableQuota(1000, 5000)).toBe(0);
    expect(calculateAvailableQuota(10_000_000, 6_500_000)).toBe(3_500_000);
  });

  it("RN-05 should accept an amount equal to the available quota and reject one peso more", () => {
    expect(() => assertWithinQuota(3_500_000, 3_500_000)).not.toThrow();
    expect(() => assertWithinQuota(3_500_001, 3_500_000)).toThrow(QuotaExceededError);
  });
});
