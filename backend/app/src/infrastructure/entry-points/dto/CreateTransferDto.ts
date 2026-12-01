import {
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  validateOrReject,
  ValidationError,
} from "class-validator";
import { InvalidDataError } from "@model/errors";
import { MAX_DESCRIPTION_LENGTH, MIN_AMOUNT } from "@model/Transfer";

const ACCOUNT_ID_PATTERN = /^[A-Za-z0-9_-]{1,40}$/;
const NO_CONTROL_CHARS = /^[^\p{Cc}]*$/u;

// Los nombres de los campos de entrada (cuentaInscritaId, monto, descripcion) son el contrato del enunciado.
export class CreateTransferDto {
  @IsUUID(undefined, { message: "Idempotency-Key debe ser un UUID" })
  idempotencyKey!: string;

  @IsString({ message: "cuentaInscritaId es obligatorio" })
  @Matches(ACCOUNT_ID_PATTERN, { message: "cuentaInscritaId tiene un formato inválido" })
  registeredAccountId!: string;

  @IsInt({ message: "monto debe ser un número entero en pesos" })
  @Min(MIN_AMOUNT, { message: `monto mínimo ${MIN_AMOUNT}` })
  @Max(Number.MAX_SAFE_INTEGER, { message: "monto fuera de rango" })
  amount!: number;

  @IsOptional()
  @IsString({ message: "descripcion debe ser texto" })
  @MaxLength(MAX_DESCRIPTION_LENGTH, { message: `descripcion admite máximo ${MAX_DESCRIPTION_LENGTH} caracteres` })
  @Matches(NO_CONTROL_CHARS, { message: "descripcion no admite caracteres de control" })
  description!: string | null;

  // Solo se copian los campos conocidos: cualquier otro (por ejemplo "cliente") se ignora, nunca se usa (RN-01).
  static async create(body: unknown, idempotencyKey: unknown): Promise<CreateTransferDto> {
    const raw = isObject(body) ? body : {};
    const dto = new CreateTransferDto();
    dto.idempotencyKey = idempotencyKey as string;
    dto.registeredAccountId = trim(raw["cuentaInscritaId"]) as string;
    dto.amount = raw["monto"] as number;
    dto.description = normalizeDescription(raw["descripcion"]) as string | null;
    try {
      await validateOrReject(dto, { forbidUnknownValues: false });
    } catch (error) {
      throw toInvalidData(error);
    }
    return dto;
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function trim(value: unknown): unknown {
  return typeof value === "string" ? value.trim() : value;
}

// RN-10: la descripción se recorta y un valor vacío equivale a no enviarla (null).
function normalizeDescription(value: unknown): unknown {
  const trimmed = trim(value);
  return trimmed === "" || trimmed === undefined ? null : trimmed;
}

const WIRE_FIELD_NAMES: Readonly<Record<string, string>> = {
  idempotencyKey: "Idempotency-Key",
  registeredAccountId: "cuentaInscritaId",
  amount: "monto",
  description: "descripcion",
};

function toInvalidData(error: unknown): InvalidDataError {
  if (!Array.isArray(error)) {
    return new InvalidDataError("Cuerpo o encabezados inválidos", {}, { cause: error });
  }
  const fields: Record<string, string> = {};
  for (const failure of error as ValidationError[]) {
    const name = WIRE_FIELD_NAMES[failure.property] ?? failure.property;
    fields[name] = Object.values(failure.constraints ?? {})[0] ?? "valor inválido";
  }
  return new InvalidDataError("Cuerpo o encabezados inválidos", fields);
}
