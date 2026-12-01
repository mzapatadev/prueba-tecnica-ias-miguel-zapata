# Reglas de negocio: regla → código → prueba

| ID | Regla | Dónde se implementa | Pruebas que la cubren |
|---|---|---|---|
| RN-01 | El cliente sale del token, nunca del cuerpo | `AuthenticateRequest`, `CreateTransferDto.create` (ignora campos extra) | `transfers.test.ts` «RN-01 should ignore a customer sent in the body…» |
| RN-02 | Antes del corte (20:00 Colombia) de un día hábil → ese día; en el corte o después → siguiente hábil | `AccountingDayCalculator.calculate` | `AccountingDayCalculator.test.ts` (19:59, 20:00, 20:10) |
| RN-03 | Sábado, domingo o festivo → siguiente día hábil | `AccountingDayCalculator.nextBusinessDay` | misma suite (sábado, domingo, 8-dic, 25-dic, 1-ene) |
| RN-04 | El día se evalúa en hora de Colombia (UTC−5), no en UTC | `COLOMBIA_OFFSET_HOURS` | «should use the Colombia date, not the UTC date, at 00:30 UTC» |
| RN-05 | Cupo disponible = cupo diario − monto vigente del día contable; el monto no puede superarlo → 422 `CUPO_EXCEDIDO` con `cupoDisponible` | `Quota.ts`, `CreateTransfer.create` | «should answer 422 CUPO_EXCEDIDO with cupoDisponible 3.500.000…», «exactly the available quota and reject the next peso» |
| RN-06 | Las transferencias rechazadas liberan su monto | `consumesQuota`, consulta `status <> 'REJECTED'` | `Models.test.ts`; cupo 3.500.000 (tr_9004 rechazada) en `accounts.test.ts` |
| RN-07 | Verificar cupo e insertar en una sola transacción; la transferencia nace `PENDIENTE` | `SqliteTransferRepository.runAtomically`, `CreateTransfer` | «should never exceed the quota when simultaneous requests with different keys compete…», «RN-07 should create a PENDIENTE transfer…» |
| RN-08 | Idempotencia: misma clave y cuerpo → respuesta original; otro cuerpo → 409; también con peticiones simultáneas | `CreateTransfer.resolveReplay`, tabla `idempotency`, `fingerprintOf` | 7 pruebas en `transfers.test.ts` (grupo «idempotency and concurrency») |
| RN-09 | El listado devuelve solo las cuentas **activas** del cliente | `GetRegisteredAccounts`, `listActiveAccounts` | `accounts.test.ts` |
| RN-10 | `monto` entero ≥ 1.000; `descripcion` recortada, ≤ 100, sin caracteres de control; `Idempotency-Key` UUID | `CreateTransferDto` | 11 casos de validación + clave faltante/inválida + JSON roto + cuerpo grande |
| RN-11 | Errores `{ codigo, mensaje }` sin detalles internos | `ErrorHandler.ts` | «RN-11 should answer 500 ERROR_INTERNO…», ruta inexistente |
| RN-12 | El número completo nunca sale del servidor ni va a los logs | `maskNumber`, `Presenters.ts`, `Tracing.ts` | «RN-12 should never expose the full account number», front: «never render a full account number» |
| RN-13 | Sesión: 401 sin token válido o tras > 5 min de inactividad; cada petición la renueva | `AuthenticateRequest`, `InMemorySessionStore` | 4 pruebas de 401, límite exacto de 5 min, reapertura |
| RN-14 | La cuenta debe pertenecer al cliente; si no → 404 | `CreateTransfer.create` (`findCustomerAccount`) | «RN-14 should answer 404 CUENTA_NO_ENCONTRADA… (ci_07)» |
| RN-15 | La cuenta debe estar activa; si no → 422 `CUENTA_INACTIVA` | `isActive`, `CreateTransfer.create` | «RN-15 should answer 422 CUENTA_INACTIVA… (ci_03)» |

Solicitudes de ejemplo de 4.1 (reloj fijo en 2026-12-09T15:00Z): ci_01 por 7.000.000 → 422 `CUPO_EXCEDIDO` con `cupoDisponible` 3.500.000; ci_03 por 500.000 → 422 `CUENTA_INACTIVA`; ci_07 por 100.000 → 404 `CUENTA_NO_ENCONTRADA`.
