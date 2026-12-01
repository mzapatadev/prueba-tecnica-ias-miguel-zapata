// Los valores de ErrorCode son los códigos del contrato HTTP del enunciado (sección 4.2).
export type ErrorCode =
  | "DATOS_INVALIDOS"
  | "NO_AUTENTICADO"
  | "CUENTA_NO_ENCONTRADA"
  | "CLAVE_REUTILIZADA"
  | "CUENTA_INACTIVA"
  | "CUPO_EXCEDIDO"
  | "CALENDARIO_INVALIDO";

export abstract class DomainError extends Error {
  abstract readonly code: ErrorCode;

  protected constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
  }
}

export class InvalidDataError extends DomainError {
  readonly code = "DATOS_INVALIDOS";

  constructor(
    message: string,
    readonly fields: Readonly<Record<string, string>> = {},
    options?: { cause?: unknown },
  ) {
    super(message, options);
    this.name = "InvalidDataError";
    Object.setPrototypeOf(this, InvalidDataError.prototype);
  }
}

export class UnauthenticatedError extends DomainError {
  readonly code = "NO_AUTENTICADO";

  constructor(message = "Token inválido o sesión vencida", options?: { cause?: unknown }) {
    super(message, options);
    this.name = "UnauthenticatedError";
    Object.setPrototypeOf(this, UnauthenticatedError.prototype);
  }
}

export class AccountNotFoundError extends DomainError {
  readonly code = "CUENTA_NO_ENCONTRADA";

  constructor(options?: { cause?: unknown }) {
    super("La cuenta inscrita no existe para este cliente", options);
    this.name = "AccountNotFoundError";
    Object.setPrototypeOf(this, AccountNotFoundError.prototype);
  }
}

export class InactiveAccountError extends DomainError {
  readonly code = "CUENTA_INACTIVA";

  constructor(options?: { cause?: unknown }) {
    super("La cuenta inscrita no está activa", options);
    this.name = "InactiveAccountError";
    Object.setPrototypeOf(this, InactiveAccountError.prototype);
  }
}

export class QuotaExceededError extends DomainError {
  readonly code = "CUPO_EXCEDIDO";

  constructor(
    readonly availableQuota: number,
    options?: { cause?: unknown },
  ) {
    super("El monto supera el cupo disponible", options);
    this.name = "QuotaExceededError";
    Object.setPrototypeOf(this, QuotaExceededError.prototype);
  }
}

export class KeyReusedError extends DomainError {
  readonly code = "CLAVE_REUTILIZADA";

  constructor(options?: { cause?: unknown }) {
    super("La Idempotency-Key ya se usó con un cuerpo distinto", options);
    this.name = "KeyReusedError";
    Object.setPrototypeOf(this, KeyReusedError.prototype);
  }
}

export class InvalidCalendarError extends DomainError {
  readonly code = "CALENDARIO_INVALIDO";

  constructor(options?: { cause?: unknown }) {
    super("El calendario bancario no permite resolver el día contable", options);
    this.name = "InvalidCalendarError";
    Object.setPrototypeOf(this, InvalidCalendarError.prototype);
  }
}
