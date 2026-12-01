import { createHash } from "node:crypto";

export interface TransferBody {
  readonly registeredAccountId: string;
  readonly amount: number;
  readonly description: string | null;
}

// RN-08: la huella identifica el contenido normalizado de la solicitud; el orden fijo de campos
// hace que el mismo cuerpo produzca siempre la misma huella.
export function fingerprintOf(body: TransferBody): string {
  const canonical = JSON.stringify([body.registeredAccountId, body.amount, body.description]);
  return createHash("sha256").update(canonical).digest("hex");
}
