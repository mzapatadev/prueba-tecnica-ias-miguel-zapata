# Guía de extensión: programar una transferencia hasta 30 días a futuro

Para una persona desarrolladora junior. Léela completa antes de tocar código. Se asume que ya ejecutaste `npm test` en `backend/` y `frontend/` y están en verde (si no, detente: no sabrías si rompiste algo).

## 0. La historia

> Como cliente quiero indicar una **fecha** (hasta 30 días a futuro) para que mi transferencia se programe.

Esta guía cubre **crear** la transferencia programada. Quedan fuera (otras historias): ejecutarla el día programado, cancelarla, listarla.

## 1. Decisiones que debes confirmar con producto antes de programar (si no, aplica el supuesto y regístralo en `DECISIONES.md`)

| Duda | Supuesto recomendado |
|---|---|
| ¿«30 días» son calendario? ¿contados desde cuándo? | Días calendario, hora de Colombia, contados desde hoy: `hoy ≤ fecha ≤ hoy + 30`. |
| ¿La fecha puede caer en sábado, domingo o festivo? | Sí; el **día contable** será el siguiente hábil (misma regla RN-03/RN-04). |
| ¿Contra qué cupo se valida? | El del **día contable programado**, no el de hoy. El cupo de hoy no cambia. |
| ¿Qué estado tiene? | Hace falta uno nuevo, `SCHEDULED` («PROGRAMADA» en el contrato). Consume cupo como `PENDING`. |
| ¿Qué pasa si la cuenta se inactiva antes de la fecha? | Fuera de esta historia; anótalo en `RIESGOS.md`. |

## 2. Reglas que debes **reutilizar** (no las copies)

| Regla | Dónde está | Cómo la usas |
|---|---|---|
| Día contable | `backend/app/src/domain/model/AccountingDayCalculator.ts` | Añade un método público, p. ej. `businessDayOnOrAfter(date: string)`, que reutilice `isBusinessDay`/`nextBusinessDay`. No reescribas el calendario ni el corte. |
| Cupo | `domain/model/Quota.ts` (`calculateAvailableQuota`, `assertWithinQuota`) y `tx.sumActiveAmountForDay` | Llámalos con el día contable programado. |
| Idempotencia | `domain/usecase/CreateTransfer.ts` + `helper/fingerprint.ts` | La fecha forma parte de la huella; si no, cambiarla con la misma clave no daría 409. |
| Validación del cuerpo | `infrastructure/entry-points/dto/CreateTransferDto.ts` | Agrega `fechaProgramada` opcional (formato `YYYY-MM-DD`). Errores con `campos`. |
| Reloj | puerto `Clock` | Nunca uses `new Date()` en el dominio: usa `this.clock.now()`. |
| Presentación | `entry-points/presenters/Presenters.ts` | Traduce `SCHEDULED` → `PROGRAMADA`. |

## 3. Archivos a tocar (en este orden: primero la prueba que falla)

**Backend** (`backend/`)

1. `tests/api/transfers.test.ts` y `tests/domain/AccountingDayCalculator.test.ts`: escribe las pruebas de la sección 4 (deben fallar).
2. `app/src/domain/model/Transfer.ts`: agrega `"SCHEDULED"` a `TransferStatus` y un campo opcional `scheduledFor` (si lo modelas) o usa solo `accountingDay`.
3. `app/src/domain/model/AccountingDayCalculator.ts`: método `businessDayOnOrAfter`.
4. `app/src/domain/usecase/CreateTransfer.ts`: si hay `scheduledFor`, calcula `accountingDay` con el método nuevo en vez de `calculate(now)` y valida la ventana (hoy…hoy+30, según el reloj). Extrae la validación a una función pequeña: la complejidad cognitiva debe seguir ≤ 15.
5. `app/src/infrastructure/entry-points/dto/CreateTransferDto.ts`: campo `fechaProgramada` opcional.
6. `app/src/infrastructure/adapters/sqlite/Database.ts`: la restricción `CHECK (status IN (...))` **no se puede modificar con `ALTER`** en SQLite. Crea una migración que reconstruya la tabla (o elimina el `CHECK` y valida en el dominio, y lo registras como decisión). Mantén el índice `ix_transfers_quota`.
7. `app/src/infrastructure/adapters/sqlite/SqliteTransferRepository.ts`: la suma de cupo usa `status <> 'REJECTED'`; `SCHEDULED` debe seguir sumando. Revisa que ninguna consulta enumere estados.
8. `app/src/infrastructure/entry-points/presenters/Presenters.ts` y `config/Swagger.ts`: nuevo estado y campo.

**Frontend** (`frontend/`)

9. `src/domain/model/transfers.ts`: `scheduledFor?` en `TransferInput`.
10. `src/domain/use-case/IntentKey.ts`: la firma de la intención incluye la fecha (si no, cambiar la fecha reutilizaría la clave).
11. `src/presentation/component/TransferForm.tsx`: campo de fecha con `<label>`, ayuda («hasta 30 días») y error enlazado (usa `Field`); esquema Yup con el mismo rango.
12. `src/infrastructure/adapter/api/service/HttpTransferGateway.ts`: envía `fechaProgramada` solo si existe.
13. `tests/page.test.tsx` y `tests/gateway.test.ts`: pruebas de la sección 4.

**Documentación:** `DECISIONES.md` (supuestos y decisiones nuevas), `RIESGOS.md`, `README.md` (contrato) y esta guía si algo cambió.

## 4. Pruebas que debes escribir (con nombre `should … when …`)

Backend
- should create a SCHEDULED transfer with the accounting day of the scheduled date when `fechaProgramada` is within 30 days.
- should assign the next business day when the scheduled date is a Saturday, Sunday or holiday (usa 2026-12-12, 2026-12-13 y 2026-12-25).
- should accept the boundary dates today and today + 30, and reject yesterday and today + 31 with 400 `DATOS_INVALIDOS` (`campos.fechaProgramada`).
- should validate the quota against the scheduled accounting day and leave today's quota untouched.
- should answer 409 `CLAVE_REUTILIZADA` when the same key arrives with a different `fechaProgramada`.
- should keep returning the original response when the same key and body repeat (idempotencia intacta).
- should not exceed the quota when two simultaneous requests schedule for the same day with different keys.
- should keep today's flow unchanged when `fechaProgramada` is not sent (regresión: las pruebas actuales deben seguir pasando sin tocarlas).

Frontend
- should show a date field with an associated label and a hint, and no axe violations.
- should block dates outside the window with the same message as the server.
- should renew the Idempotency-Key when the date changes and reuse it on retry.

## 5. Qué NO debes romper

1. **La atomicidad:** cupo + inserción + registro de idempotencia siguen en **una** transacción (`runAtomically`). No mezcles lecturas fuera de ella.
2. **La idempotencia:** la repetición se resuelve **antes** de validar cuenta y cupo; no cambies el orden.
3. **El contrato existente:** rutas, campos y códigos en español de 4.2. `fechaProgramada` es **opcional**; sin ella nada cambia.
4. **El número de cuenta:** nunca en respuestas ni en logs; solo `numeroEnmascarado`.
5. **El rendimiento:** la consulta de cupo debe seguir usando `ix_transfers_quota` (revisa con `npm run perf` que el plan diga `COVERING INDEX` y que p95 siga < 300 ms).
6. **El reloj inyectado:** no uses la fecha del sistema directamente.
7. **El cliente:** no guardes la clave ni datos de la transferencia en `localStorage`/`sessionStorage`/IndexedDB.
8. **Accesibilidad:** etiqueta asociada, error con `aria-describedby`, foco visible; `axe` debe seguir sin violaciones.

## 6. Cómo saber que terminaste

- `npm test` y `npm run lint` en verde en `backend/` y `frontend/`; `npm run perf` dentro de objetivo.
- Las pruebas de la sección 4 existen, **fallaron primero** y ahora pasan.
- `DECISIONES.md` tiene tus supuestos y decisiones; commits pequeños en inglés (`feat:`, `test:`, `docs:`).
