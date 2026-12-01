# Contexto de negocio y glosario español → inglés

## El problema en pocas líneas

Banco Cordillera deja transferir a cuentas inscritas de otros bancos (liquidadas por ACH). En la versión 1, los clientes empresariales veían un error en pantalla y, aun así, el dinero salía dos o tres veces. La versión 2 es un corte vertical nuevo: API + pantalla, con día contable, cupo diario e idempotencia correctos. Además hay que explicar el incidente (`INCIDENTE.md`).

Actores: **cliente** (personas, pyme, empresarial), **gateway** del banco (corta a 3 s con 504), **servicio** de transferencias, **ACH** (fuera de alcance: liquida después).

## Glosario (el código usa el término en inglés)

| Término del enunciado | Nombre en el código | Notas |
|---|---|---|
| Cuenta inscrita | `RegisteredAccount` | `numero` → `number`, `titular` → `holder`, `banco` → `bank`, `estado` → `status` |
| Transferencia | `Transfer` | estados: `PENDIENTE`→`PENDING`, `APLICADA`→`APPLIED`, `RECHAZADA`→`REJECTED` |
| Cliente | `Customer` | segmentos: personas→`individual`, pyme→`sme`, empresarial→`enterprise` |
| Cupo diario / disponible | `dailyQuota` / `availableQuota` | `Quota.ts` |
| Día contable | `accountingDay` | `AccountingDayCalculator` |
| Corte (20:00 Colombia) | `CUTOFF_HOUR` | UTC−5, sin horario de verano |
| Día hábil / festivo | `isBusinessDay` / `BankCalendar.isHoliday` | |
| Número enmascarado | `maskNumber` → `numeroEnmascarado` en la API | solo 4 últimos dígitos |
| Idempotency-Key | `idempotencyKey` / `IntentKey` (front) | una por **intención** |
| Reloj | `Clock` | inyectado |
| Sesión | `SessionStore` / `AuthenticateRequest` | 5 min de inactividad |

Los **nombres del contrato HTTP** (rutas, campos, códigos de error) siguen en español: los traducen `Presenters.ts` y `CreateTransferDto.ts`.

## Ambigüedades y su resolución

Están en la tabla de **Supuestos** de `DECISIONES.md` (S-01 a S-14). Las más importantes: la sesión vence con más de 5 min (no en el minuto 5 exacto), campos desconocidos del cuerpo se ignoran, los errores no se guardan para idempotencia y solo hay 5 festivos.
