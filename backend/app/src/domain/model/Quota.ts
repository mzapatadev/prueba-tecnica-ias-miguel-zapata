import { QuotaExceededError } from "@model/errors";

// RN-05: cupo disponible = cupo diario - monto vigente (no rechazado) del día contable.
export function calculateAvailableQuota(dailyQuota: number, activeAmountOfDay: number): number {
  return Math.max(dailyQuota - activeAmountOfDay, 0);
}

export function assertWithinQuota(amount: number, availableQuota: number): void {
  if (amount > availableQuota) {
    throw new QuotaExceededError(availableQuota);
  }
}
