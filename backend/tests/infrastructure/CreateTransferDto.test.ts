import { ValidationError } from "class-validator";
import { InvalidDataError } from "@model/errors";
import { CreateTransferDto } from "@entry-point/dto/CreateTransferDto";

const mockValidate = jest.fn<Promise<void>, unknown[]>();

jest.mock("class-validator", () => ({
  ...jest.requireActual<object>("class-validator"),
  validateOrReject: (...args: unknown[]): Promise<void> => mockValidate(...args),
}));

const KEY = "3f2b8c1e-8a4d-4c1b-9f6e-2d7a5b9c0e11";

describe("CreateTransferDto", () => {
  beforeEach(() => mockValidate.mockReset());

  it("RN-10 should treat a non-object body (array) as empty and keep the key", async () => {
    mockValidate.mockResolvedValue(undefined);

    const dto = await CreateTransferDto.create([1, 2], KEY);

    expect(dto).toMatchObject({ idempotencyKey: KEY, description: null });
    expect(dto.amount).toBeUndefined();
  });

  it("RN-11 should wrap an unexpected validator failure without exposing it", async () => {
    mockValidate.mockRejectedValue(new Error("validator crashed"));

    const error = await CreateTransferDto.create({}, KEY).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(InvalidDataError);
    expect((error as InvalidDataError).fields).toEqual({});
  });

  it("RN-10 should fall back to the property name and a generic message for unknown failures", async () => {
    const failure = Object.assign(new ValidationError(), { property: "otro", constraints: undefined });
    mockValidate.mockRejectedValue([failure]);

    const error = await CreateTransferDto.create({}, KEY).catch((e: unknown) => e);

    expect((error as InvalidDataError).fields).toEqual({ otro: "valor inválido" });
  });
});
