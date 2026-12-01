import { useEffect, useState } from "react";

// El servidor vence la sesión a los 5 min de inactividad; se avisa al minuto 4 para que la persona pueda
// extenderla (WCAG 2.2.1 Tiempo ajustable: quien usa lector de pantalla tarda 6 min 40 s en promedio).
const WARNING_MINUTE = 4;
const SECONDS_PER_MINUTE = 60;
const MS_PER_SECOND = 1000;
export const SESSION_WARNING_AFTER_MS = WARNING_MINUTE * SECONDS_PER_MINUTE * MS_PER_SECOND;

export function useSessionWarning(lastActivityAt: number, enabled: boolean): boolean {
  const [warn, setWarn] = useState(false);

  useEffect(() => {
    setWarn(false);
    if (!enabled) {
      return undefined;
    }
    const remaining = Math.max(SESSION_WARNING_AFTER_MS - (Date.now() - lastActivityAt), 0);
    const timer = setTimeout(() => setWarn(true), remaining);
    return () => clearTimeout(timer);
  }, [lastActivityAt, enabled]);

  return warn;
}
