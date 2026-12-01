const pesos = new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 });
const dateFormat = new Intl.DateTimeFormat("es-CO", { dateStyle: "full", timeZone: "UTC" });

export function formatPesos(value: number): string {
  return pesos.format(value);
}

// El día contable llega como YYYY-MM-DD; se formatea en UTC para que no cambie de día según la zona del navegador.
export function formatAccountingDay(isoDate: string): string {
  return dateFormat.format(new Date(`${isoDate}T00:00:00Z`));
}
