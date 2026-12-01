import { TransferGateway } from "@gateway/TransferGateway";
import { ApiFailure } from "@model/ApiFailure";
import { AccountsOverview, TransferInput, TransferReceipt } from "@model/transfers";

export const REQUEST_TIMEOUT_MS = 10_000;
const GENERIC_ERROR_MESSAGE = "No pudimos completar la operación. Intenta de nuevo.";
const NETWORK_ERROR_MESSAGE = "No pudimos comunicarnos con el servicio. Revisa tu conexión.";
const TIMEOUT_MESSAGE = "El servicio tardó demasiado en responder.";

interface WireAccount {
  id: string;
  alias: string;
  banco: string;
  tipo: string;
  numeroEnmascarado: string;
  titular: string;
}

interface WireOverview {
  diaContable: string;
  cupoDiario: number;
  cupoDisponible: number;
  cuentas: WireAccount[];
}

interface WireReceipt {
  id: string;
  estado: string;
  monto: number;
  diaContable: string;
  cupoDisponible: number;
}

interface WireError {
  codigo?: unknown;
  mensaje?: unknown;
  campos?: unknown;
  cupoDisponible?: unknown;
}

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};
}

function toFields(value: unknown): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const [name, message] of Object.entries(asRecord(value))) {
    if (typeof message === "string") {
      fields[name] = message;
    }
  }
  return fields;
}

export class HttpTransferGateway implements TransferGateway {
  constructor(private readonly baseUrl: string) {}

  async getAccounts(token: string): Promise<AccountsOverview> {
    const wire = await this.request<WireOverview>("/v1/cuentas-inscritas", { method: "GET" }, token);
    return {
      accountingDay: wire.diaContable,
      dailyQuota: wire.cupoDiario,
      availableQuota: wire.cupoDisponible,
      accounts: wire.cuentas.map(account => ({
        id: account.id,
        alias: account.alias,
        bank: account.banco,
        type: account.tipo,
        maskedNumber: account.numeroEnmascarado,
        holder: account.titular,
      })),
    };
  }

  async createTransfer(token: string, idempotencyKey: string, input: TransferInput): Promise<TransferReceipt> {
    const wire = await this.request<WireReceipt>(
      "/v1/transferencias",
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": idempotencyKey },
        body: JSON.stringify({
          cuentaInscritaId: input.registeredAccountId,
          monto: input.amount,
          ...(input.description.trim() === "" ? {} : { descripcion: input.description.trim() }),
        }),
      },
      token,
    );
    return {
      id: wire.id,
      status: wire.estado,
      amount: wire.monto,
      accountingDay: wire.diaContable,
      availableQuota: wire.cupoDisponible,
    };
  }

  private async request<T>(path: string, init: RequestInit, token: string): Promise<T> {
    const response = await this.send(path, init, token);
    const body: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      throw toFailure(response.status, body);
    }
    return body as T;
  }

  private async send(path: string, init: RequestInit, token: string): Promise<Response> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const response = await fetch(`${this.baseUrl}${path}`, {
        ...init,
        headers: { ...(init.headers as Record<string, string> | undefined), Authorization: `Bearer ${token}` },
        signal: controller.signal,
        credentials: "omit",
      });
      clearTimeout(timer);
      return response;
    } catch (error) {
      clearTimeout(timer);
      const timedOut = controller.signal.aborted;
      throw new ApiFailure(
        timedOut ? TIMEOUT_MESSAGE : NETWORK_ERROR_MESSAGE,
        { kind: timedOut ? "timeout" : "network" },
        { cause: error },
      );
    }
  }
}

// Un 502/503/504 del gateway puede llegar sin cuerpo JSON: nunca se asume que "mensaje" existe.
function toFailure(status: number, body: unknown): ApiFailure {
  const wire = asRecord(body) as WireError;
  const message = typeof wire.mensaje === "string" ? wire.mensaje : GENERIC_ERROR_MESSAGE;
  return new ApiFailure(message, {
    kind: "http",
    status,
    ...(typeof wire.codigo === "string" ? { code: wire.codigo } : {}),
    fields: toFields(wire.campos),
    ...(typeof wire.cupoDisponible === "number" ? { availableQuota: wire.cupoDisponible } : {}),
  });
}
