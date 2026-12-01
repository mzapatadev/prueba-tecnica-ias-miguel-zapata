export type FailureKind = "network" | "timeout" | "http";

const FIRST_SERVER_ERROR_STATUS = 500;
const UNAUTHENTICATED_STATUS = 401;

export interface ApiFailureDetails {
  readonly kind: FailureKind;
  readonly status?: number;
  readonly code?: string;
  readonly fields?: Readonly<Record<string, string>>;
  readonly availableQuota?: number;
}

// Fallo de la API ya traducido: la pantalla nunca lee propiedades de un cuerpo que puede no existir
// (el fallo del cliente de la versión 1 fue justamente asumir un cuerpo en un 504 del gateway).
export class ApiFailure extends Error {
  readonly kind: FailureKind;
  readonly status: number | null;
  readonly code: string | null;
  readonly fields: Readonly<Record<string, string>>;
  readonly availableQuota: number | null;

  constructor(message: string, details: ApiFailureDetails, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "ApiFailure";
    Object.setPrototypeOf(this, ApiFailure.prototype);
    this.kind = details.kind;
    this.status = details.status ?? null;
    this.code = details.code ?? null;
    this.fields = details.fields ?? {};
    this.availableQuota = details.availableQuota ?? null;
  }

  // Sin respuesta o con error de servidor no se sabe si la transferencia se creó: se reintenta con la MISMA clave.
  get isAmbiguous(): boolean {
    return this.kind !== "http" || (this.status ?? 0) >= FIRST_SERVER_ERROR_STATUS;
  }

  get isSessionExpired(): boolean {
    return this.status === UNAUTHENTICATED_STATUS;
  }
}
