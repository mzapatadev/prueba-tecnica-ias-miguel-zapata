# Incidente de la versión 1: dinero que salió dos o tres veces

Fuente única: el extracto del enunciado (4.1), 18-nov-2026, hora de Colombia. `[web]` es la consola del navegador, `[gw]` el gateway y `[api]` el servicio. Los cálculos de este documento salen de las marcas de tiempo del extracto; lo que **no** se puede demostrar con él está marcado como *inferencia*.

## 1. Resumen

| Cliente | Intentos | Transferencias creadas | Monto deseado | Monto que salió |
|---|---|---|---|---|
| cli_10442 (personas) | 1 | 1 (`tr_55120`) | 850.000 | 850.000 (correcto) |
| cli_20931 (empresarial) | 3 (original + 2 reintentos automáticos) | 3 (`tr_55121`, `tr_55122`, `tr_55123`) | 48.000.000 | **144.000.000** (96 M de más) |
| cli_31007 (empresarial) | 1 visible | 1 (`tr_55124`) | 12.500.000 | 12.500.000, pero el cliente recibió un 504 |

**Causa raíz (capa cliente + contrato de idempotencia):** el cliente web de la v1 reintenta con una *petición nueva* —y una `Idempotency-Key` nueva— ante cada 502/503/504, de modo que el servidor no puede reconocer que son la misma intención. **Disparador (capa servicio/datos):** `validarCupo` tarda ≈ 3,5–4,0 s para los clientes empresariales, más que el corte de 3 s del gateway, que responde 504 mientras el servicio **sigue procesando y confirma** la transferencia.

## 2. Cronología (cli_20931, el caso con duplicados)

| Hora | Origen | Evento | Lectura |
|---|---|---|---|
| 14:02:31.502 | web | POST `idem=c3d0-11`, 48.000.000 | intento 1 |
| 14:02:31.530 | api | inicio `req=b17` | +28 ms: la red y el gateway no son el problema |
| 14:02:32.006 | api | WARN pool 19/20, `espera=0ms` | nadie esperó conexión |
| 14:02:34.530 | gw | 504 a los 3000 ms | el gateway abandona; **el servicio no se entera** |
| 14:02:34.541 | web | 504, reintento 1/2 | |
| 14:02:34.548 | web | `TypeError … 'mensaje'` en `mostrarError` | el 504 del gateway no trae JSON; el manejador de errores rompe |
| 14:02:35.044 | web | POST `idem=e98b-42` (**clave distinta**) | intento 2 = petición nueva |
| 14:02:35.468 | api | `b17 validarCupo dur=3938ms` | la petición 1 sigue viva |
| 14:02:35.512 | api | **commit `tr_55121`**, total 3982 ms | el servicio confirma 982 ms después del 504 |
| 14:02:38.071 | gw | 504 para `b18` | |
| 14:02:38.583 | web | POST `idem=02af-77` (**otra clave**) | intento 3 |
| 14:02:39.140 | api | **commit `tr_55122`** (`b18`, 4069 ms) | duplicado |
| 14:02:41.610 | gw | 504 para `b19`; el web se rinde: «No pudimos completar la transferencia, intenta de nuevo» | el cliente cree que **no salió nada** |
| 14:02:42.627 | api | **commit `tr_55123`** (`b19`, 4017 ms) | triplicado |

cli_31007 (14:03:02): una petición, `validarCupo = 3528 ms` con el servicio **sin otra carga visible** (la última petición de cli_20931 terminó a las 14:02:42), 504 a los 3000 ms y commit `tr_55124` a las 14:03:05.951. Dinero salido con error en pantalla; en el extracto no hay reintento, pero «intenta de nuevo» invita al reintento manual, que también sería una petición nueva.

## 3. Hipótesis y evidencia con que se descartaron

| # | Hipótesis | Veredicto | Evidencia |
|---|---|---|---|
| H1 | Lentitud de red o del gateway | **Descartada** | El servicio recibe cada petición 27–28 ms después del navegador; el gateway corta exactamente a los 3000 ms de su recepción (31.530 → 34.530); la lentitud está **dentro** de `validarCupo`. |
| H2 | Agotamiento del pool de conexiones | **Descartada como causa** | `espera=0ms`: ninguna petición esperó una conexión. Con 19/20 activas el pool está cerca del límite (alerta de capacidad), pero la demora no es de espera. cli_31007 se demora igual estando solo. |
| H3 | Commit lento o bloqueo de escritura | **Descartada** | Entre `validarCupo` y `commit` pasan 44 ms (b17), 50 ms (b18), 92 ms (b19) y 85 ms (c40). |
| H4 | Contención entre los propios reintentos | **Descartada como causa principal; sí agrava** | `validarCupo` dura 3938 / 4019 / 3925 ms con 1, 2 y 3 peticiones en vuelo, y 3528 ms estando solo (c40): el tiempo no crece con la concurrencia. Pero cada reintento **añade** otra consulta de ≈ 4 s al mismo cliente (amplificación de carga). |
| H5 | El costo de `validarCupo` crece con el histórico del cliente | **Confirmada como disparador (por inferencia)** | cli_10442 (< 500 filas): 41 ms. Empresariales (> 380.000 filas, migradas desde 2023): 3,5–4,0 s, es decir ≈ 90× más tiempo para ≈ 760× más filas; el patrón es el de una consulta que recorre una porción grande del histórico en lugar de usar un índice por (cliente, día contable). *Falta la consulta real* (no está en el extracto): se confirmaría con `EXPLAIN` y el log de consultas lentas. |
| H6 | El servicio no es idempotente / el cliente cambia la clave | **Confirmada como causa raíz** | Las tres peticiones de cli_20931 llevan `idem` distintas (`c3d0-11`, `e98b-42`, `02af-77`) y el enunciado dice que la v1 reintenta «con una petición nueva». Las tres terminan en commit. Además, el servicio no cancela el trabajo cuando el gateway corta (el commit llega ≈ 1 s después del 504). |
| H7 | Falla del cupo diario | **Descartada** | 3 × 48 M = 144 M < 300 M del cupo: el cupo no podía frenarlas. Además `b18` lee el cupo (35.07–39.09) antes del commit de `b17` (35.51): la verificación **no es atómica** con la inserción. |

## 4. Causa raíz y su capa

1. **Raíz de los duplicados — capa cliente/contrato:** la `Idempotency-Key` identifica una *intención*, pero el cliente la genera por *petición*. El reintento no puede ser reconocido por ningún servidor.
2. **Disparador — capa servicio/datos:** `validarCupo` depende del tamaño del histórico, por eso solo los empresariales superan los 3 s del gateway. Sin esa lentitud no habría 504 ni reintentos.
3. **Agravantes:** (a) el 504 sin cuerpo rompe `mostrarError` (`TypeError`), así que el usuario no obtiene un estado fiable; (b) el mensaje «intenta de nuevo» invita a duplicar; (c) el servicio sigue trabajando tras el corte del gateway (no hay presupuesto de tiempo ni cancelación); (d) cupo y escritura no son atómicos; (e) reintentos automáticos sin *backoff* amplifican la carga justo cuando el sistema está lento.

**Por qué unos clientes sí y otros no:** el umbral de 3 s lo cruzan solo quienes tienen un histórico enorme (empresariales, > 380.000 filas y hasta 1.500 por día contable). Personas (≈ 9 transferencias al mes, < 500 filas) responden en decenas de ms y nunca llegan al gateway-timeout. *Inferencia:* el tiempo crece con el volumen migrado a inicios de noviembre y los reclamos empiezan el 18 porque más solicitudes cruzan el umbral a medida que crece el histórico.

## 5. Acciones correctivas (contener y reparar)

1. **Conciliar ya:** buscar duplicados desde el 18-nov: mismo cliente, misma cuenta, mismo monto, creados con menos de 60 s de diferencia y en `PENDIENTE`; revertirlos antes de la liquidación ACH (para cli_20931: `tr_55122` y `tr_55123`) y contactar a los clientes.
2. **Hotfix cliente v1:** una `Idempotency-Key` por intención reutilizada en los reintentos; proteger `mostrarError` contra respuestas sin cuerpo; texto que diga «no sabemos si salió, revisa tus movimientos».
3. **Hotfix servicio v1:** índice por (cliente, día contable) y consulta acotada al día; verificación de cupo e inserción en una sola transacción.

## 6. Acciones preventivas

- Pruebas de contrato de idempotencia (misma clave → una sola transferencia, también concurrente) en CI.
- Pruebas de carga con datos del tamaño de producción (38 M de filas, 380.000 por cliente empresarial) y alerta por p95 > 1 s en `crearTransferencia`.
- Presupuesto de tiempos: tiempo límite del servicio < 3 s del gateway; propagar la cancelación; reintentos solo para operaciones idempotentes y con *backoff*.
- Monitorear el pool (19/20) y la tasa de 504 por segmento.
- Si un reintento puede producir un efecto, el servidor debe poder responder «ya lo procesé» (endpoint de consulta por clave: ver DECISIONES.md, «Si tuviera más tiempo»).

## 7. Dónde lo previene la versión 2

| Falla de la v1 | Control en la v2 | Dónde / prueba |
|---|---|---|
| Clave nueva por reintento | `IntentKey`: una clave por intención, en memoria, renovada solo al tener éxito o al cambiar los datos | `frontend/src/domain/use-case/IntentKey.ts`; «should keep the SAME key on retry after a gateway 504 without body» |
| El servidor no reconoce el reintento | Tabla de idempotencia con `PRIMARY KEY (customer_id, key)` y respuesta original guardada | `CreateTransfer.resolveReplay`; «should return the original response without creating another transfer…» |
| Duplicados simultáneos (el original sigue vivo mientras llega el reintento) | Lectura de idempotencia + inserción en una transacción `BEGIN IMMEDIATE` | «should create a single transfer when 20 simultaneous requests share key and body» |
| Cupo no atómico (3 × 48 M) | Cupo e inserción en la misma transacción | «should never exceed the quota when simultaneous requests with different keys compete for it» |
| `validarCupo` O(histórico) | Día contable guardado + índice cubriente `(customer_id, accounting_day, status, amount)`: O(filas del día) | `npm run perf`: p95 ≈ 13 ms con 381.500 filas del cliente; plan `SEARCH … COVERING INDEX` |
| `TypeError` ante 504 sin cuerpo | `HttpTransferGateway` nunca asume cuerpo; todo fallo es un `ApiFailure` | «should not break on a gateway 504 without a body (the version 1 bug)» |
| «Intenta de nuevo» que invita a duplicar | Resultado incierto → formulario bloqueado + «Reintentar» (misma clave) + «no se creará una transferencia duplicada» | `RetryPanel.tsx`; «should lock the form while the outcome is uncertain…» |
| Reintento masivo sin control | Un reintento manual y consciente, no automático | decisión D-16 |

Límite honesto: la v2 no consulta el estado de una transferencia tras un resultado incierto (no hay endpoint, por el alcance); si la persona recarga durante la incertidumbre pierde la clave en memoria y debe revisar sus movimientos (RIESGOS.md, R-03).
