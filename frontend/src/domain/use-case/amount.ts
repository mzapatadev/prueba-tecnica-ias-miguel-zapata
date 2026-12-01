import { TransferInput } from "@model/transfers";

const THOUSANDS_SEPARATORS = /[.\s]/g;
const ONLY_DIGITS = /^\d+$/;

// Los montos son pesos enteros: se aceptan puntos y espacios como separador de miles y nada más.
// Devuelve null si el texto no es un entero (decimales, letras, signo, vacío).
export function parseAmount(text: string): number | null {
  const compact = text.replace(THOUSANDS_SEPARATORS, "");
  if (!ONLY_DIGITS.test(compact)) {
    return null;
  }
  const value = Number(compact);
  return Number.isSafeInteger(value) ? value : null;
}

// Formik solo llama al envío con valores válidos; si aun así el monto no es entero, se falla en voz alta.
export function buildTransferInput(account: string, amountText: string, description: string): TransferInput {
  const amount = parseAmount(amountText);
  if (amount === null) {
    throw new Error("Invalid amount");
  }
  return { registeredAccountId: account, amount, description };
}
