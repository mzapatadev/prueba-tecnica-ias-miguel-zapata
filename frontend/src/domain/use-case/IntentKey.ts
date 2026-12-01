import { TransferInput } from "@model/transfers";

// La Idempotency-Key identifica una INTENCIÓN de transferencia, no una petición HTTP: se genera una vez
// por intención y se reutiliza en cada reintento. Cambia solo si el usuario cambia el contenido o la
// transferencia se completó. (En la versión 1 cada reintento generaba una clave nueva.)
export class IntentKey {
  private current: { signature: string; key: string } | null = null;

  constructor(private readonly generate: () => string = () => crypto.randomUUID()) {}

  keyFor(input: TransferInput): string {
    const signature = JSON.stringify([input.registeredAccountId, input.amount, input.description.trim()]);
    if (this.current?.signature !== signature) {
      this.current = { signature, key: this.generate() };
    }
    return this.current.key;
  }

  complete(): void {
    this.current = null;
  }
}
