import { ApiFailure } from "@model/ApiFailure";
import { buildTransferInput, parseAmount } from "@use-case/amount";
import { IntentKey } from "@use-case/IntentKey";

describe("parseAmount", () => {
  it.each([
    ["850000", 850_000],
    ["1.500.000", 1_500_000],
    [" 2 000 ", 2000],
  ])("should parse %s as whole pesos", (text, expected) => {
    expect(parseAmount(text)).toBe(expected);
  });

  it.each(["", "abc", "1500,50", "-5000", "12e3", "9".repeat(20)])("should reject %s", text => {
    expect(parseAmount(text)).toBeNull();
  });
});

describe("IntentKey", () => {
  const input = { registeredAccountId: "ci_01", amount: 5000, description: "Hola" };

  it("should reuse the key while the intent does not change (retry)", () => {
    let counter = 0;
    const holder = new IntentKey(() => `key-${++counter}`);

    expect([holder.keyFor(input), holder.keyFor({ ...input, description: " Hola " })]).toEqual(["key-1", "key-1"]);
  });

  it("should renew the key when the data changes", () => {
    let counter = 0;
    const holder = new IntentKey(() => `key-${++counter}`);
    holder.keyFor(input);

    expect(holder.keyFor({ ...input, amount: 6000 })).toBe("key-2");
  });

  it("should renew the key after a successful transfer", () => {
    let counter = 0;
    const holder = new IntentKey(() => `key-${++counter}`);
    holder.keyFor(input);
    holder.complete();

    expect(holder.keyFor(input)).toBe("key-2");
  });

  it("should generate RFC 4122 UUIDs by default", () => {
    expect(new IntentKey().keyFor(input)).toMatch(/^[0-9a-f-]{36}$/);
  });
});

describe("ApiFailure", () => {
  it.each([
    ["network", { kind: "network" as const }, true],
    ["timeout", { kind: "timeout" as const }, true],
    ["504", { kind: "http" as const, status: 504 }, true],
    ["500", { kind: "http" as const, status: 500 }, true],
    ["422", { kind: "http" as const, status: 422 }, false],
    ["409", { kind: "http" as const, status: 409 }, false],
  ])("should flag %s as ambiguous=%s", (_name, details, expected) => {
    expect(new ApiFailure("x", details).isAmbiguous).toBe(expected);
  });

  it("should flag 401 as expired session", () => {
    expect(new ApiFailure("x", { kind: "http", status: 401 }).isSessionExpired).toBe(true);
  });
});

describe("buildTransferInput", () => {
  it("should build the input with whole pesos", () => {
    expect(buildTransferInput("ci_01", "1.000", "x")).toEqual({
      registeredAccountId: "ci_01",
      amount: 1000,
      description: "x",
    });
  });

  it("should fail loudly when the amount is not a whole number", () => {
    expect(() => buildTransferInput("ci_01", "1,5", "")).toThrow("Invalid amount");
  });
});

describe("ApiFailure without status", () => {
  it("should not be ambiguous when an HTTP failure has no status", () => {
    expect(new ApiFailure("x", { kind: "http" }).isAmbiguous).toBe(false);
  });
});
