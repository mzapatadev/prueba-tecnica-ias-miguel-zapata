import { NextFunction, Request, Response } from "express";
import logger from "@config/Logger";
import { DomainError, ErrorCode, InvalidDataError, QuotaExceededError } from "@model/errors";

const STATUS_BY_CODE: Readonly<Record<ErrorCode, number>> = {
  DATOS_INVALIDOS: 400,
  NO_AUTENTICADO: 401,
  CUENTA_NO_ENCONTRADA: 404,
  CLAVE_REUTILIZADA: 409,
  CUENTA_INACTIVA: 422,
  CUPO_EXCEDIDO: 422,
  CALENDARIO_INVALIDO: 500,
};
const STATUS_INTERNAL_ERROR = 500;
const STATUS_NOT_FOUND = 404;
const STATUS_BAD_BODY = 400;

interface ErrorBody {
  codigo: string;
  mensaje: string;
  campos?: Readonly<Record<string, string>>;
  cupoDisponible?: number;
}

export function routeNotFound(_req: Request, res: Response): void {
  res.status(STATUS_NOT_FOUND).json({ codigo: "RUTA_NO_ENCONTRADA", mensaje: "Ruta no encontrada" });
}

// Un cuerpo ilegible (JSON roto o demasiado grande) lo rechaza body-parser antes del controlador.
function isBodyParserError(error: unknown): boolean {
  const type = (error as { type?: unknown } | null)?.type;
  return typeof type === "string" && type.startsWith("entity.");
}

function toResponse(error: unknown): { status: number; body: ErrorBody } {
  if (error instanceof QuotaExceededError) {
    return {
      status: STATUS_BY_CODE[error.code],
      body: { codigo: error.code, mensaje: error.message, cupoDisponible: error.availableQuota },
    };
  }
  if (error instanceof InvalidDataError) {
    return {
      status: STATUS_BY_CODE[error.code],
      body: { codigo: error.code, mensaje: error.message, campos: error.fields },
    };
  }
  if (error instanceof DomainError && STATUS_BY_CODE[error.code] < STATUS_INTERNAL_ERROR) {
    return { status: STATUS_BY_CODE[error.code], body: { codigo: error.code, mensaje: error.message } };
  }
  if (isBodyParserError(error)) {
    return {
      status: STATUS_BAD_BODY,
      body: { codigo: "DATOS_INVALIDOS", mensaje: "El cuerpo de la solicitud no es un JSON válido" },
    };
  }
  return { status: STATUS_INTERNAL_ERROR, body: { codigo: "ERROR_INTERNO", mensaje: "Error interno del servicio" } };
}

// RN-11: el cliente solo recibe { codigo, mensaje }; el detalle interno (stack, causa) nunca sale.
export function errorHandler(error: unknown, _req: Request, res: Response, _next: NextFunction): void {
  const { status, body } = toResponse(error);
  if (status >= STATUS_INTERNAL_ERROR) {
    logger.error("unhandled error", { requestId: res.locals.requestId, type: (error as Error).name });
  }
  res.status(status).json(body);
}
