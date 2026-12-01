# Registro de decisiones — DS-FS-20261120-nde8
Inicio: 19:58 (30/11/2026, hora del correo de inicio) · Fin de la Parte 1: 20:12 · Fin: 21:45

> Plazo: 120 minutos (enunciado, sección 1), es decir, hasta las 21:58.

## Cómo trabajé
Usé un asistente de IA como apoyo para escribir código y borradores, como permite la sección 9 del enunciado. Las decisiones de este registro las revisé y las tomé yo. Estas son las que más cambiaron el resultado:

- **Orden de trabajo:** seguí el orden del enunciado (Parte 1 → 2 → 3) y llevé este archivo desde el inicio, no al final.
- **Convención de idioma:** el código en inglés, como en los proyectos de mi equipo, pero el contrato HTTP literal en español, porque es lo que pide el enunciado y lo que consumiría otro sistema (D-12).
- **Persistencia real y no en memoria:** quería que la atomicidad y la unicidad de la clave las garantizara una base de datos y no el código (D-03, D-05).
- **Revisión del entregable:** al instalar desde un clon limpio, `npm ci` fallaba por la compilación de `better-sqlite3`, y lo corregí antes de entregar (D-03). También fijé versiones que rompían la instalación (D-01).
- **Cobertura al 100 % sin trampas:** pedí llegar al 100 % sin comentarios que excluyeran código; donde había ramas imposibles, simplifiqué el código en vez de taparlas (D-22).
- **Interfaz de banco:** las cuentas como tarjetas, para que la persona confirme el destino antes de mover dinero, y la sesión como diálogo modal que bloquea el fondo (D-18, D-25).
- **Seguridad del navegador:** al revisar las competencias del cargo noté que faltaba la política de seguridad de contenido y la agregué (D-26).
- **Lo que dejé fuera a propósito:** endpoints de consulta, autenticación real, despliegue y pruebas automatizadas en varios navegadores (ver «Lo que dejé fuera y por qué»).

## Supuestos
| # | Supuesto | Por qué lo asumí | Qué cambiaría si es falso |
|---|---|---|---|
| S-01 | El cupo y el día contable de una solicitud son los del **instante de la solicitud** (reloj inyectado), no los de la fecha calendario UTC. | El glosario define el cupo "por día contable" y el día contable depende del corte de las 20:00 de Colombia. | Si el cupo fuera por fecha calendario, `sumActiveAmountForDay` filtraría por fecha de `created_at`; las pruebas de tr_9002 y tr_9003 lo detectarían. |
| S-02 | La sesión vence cuando la inactividad es **estrictamente mayor** a 5 min; en exactamente 5:00 sigue viva. | "Vence tras 5 minutos" es ambiguo en el límite; las solicitudes de ejemplo de 4.1 están separadas justo 5 min y deben poder ejecutarse en secuencia sin 401. | Cambiar `>` por `>=` en `AuthenticateRequest`; una prueba fija el límite. |
| S-03 | Tras un 401 por inactividad la sesión se descarta y la **siguiente** petición con el mismo token abre una sesión nueva. Por eso, recién ingresado, el front reintenta una sola vez la primera carga si recibe 401 (puede venir de una sesión vieja del mismo token); si vuelve a dar 401, regresa al ingreso con «No pudimos validar tu token». Lo encontré probando la pantalla: sin esto, ingresar tras una sesión vencida mostraba «Tu sesión venció» al entrar. | La autenticación es simulada con tokens fijos y el enunciado prohíbe más endpoints (no hay login). Es la forma mínima de poder "reiniciar sesión" sin añadir superficie. | Con un proveedor real, el 401 exigiría un nuevo inicio de sesión y `SessionStore` pasaría a validar un token emitido. |
| S-04 | `descripcion` admite como máximo **100 caracteres**, sin caracteres de control; vacía equivale a no enviarla. | El enunciado no fija largo. Aparece en el extracto ACH del titular: un tope corto y sin saltos de línea evita inyección de formato. | Cambiar `MAX_DESCRIPTION_LENGTH` (back y front). |
| S-05 | Un campo desconocido en el cuerpo (por ejemplo `cliente`) se **ignora**, no se rechaza. | "El cliente sale del token, nunca del cuerpo": ignorarlo cumple la regla sin romper clientes tolerantes. Se descarta antes de calcular la huella de idempotencia. | Con `forbidNonWhitelisted` se respondería 400. |
| S-06 | Las respuestas de error (400/404/422) **no** se guardan en la tabla de idempotencia; solo la 201. | Un error no crea transferencia, así que reevaluarlo en un reintento es seguro y permite corregir el caso (p. ej. cupo liberado). El contrato solo exige repetir la respuesta original de una transferencia creada. | Guardarlas obligaría a decidir por cuánto tiempo una clave "quemada" por un error sigue bloqueada. |
| S-07 | La clave de idempotencia se evalúa **por cliente**: la misma UUID de dos clientes no colisiona. | Evita que un cliente aprenda o bloquee claves de otro. | Clave global: filtración entre clientes (se descarta). |
| S-08 | Una transferencia rechazada libera su monto en el **día contable en que fue creada**; el cupo de hoy solo cuenta las vigentes de hoy. | Glosario: "las transferencias rechazadas liberan su monto". | Si ACH rechaza al día siguiente, el cupo del día original sube (no el de hoy); ver RIESGOS.md. |
| S-09 | Solo son festivos los 5 del enunciado; una fecha fuera del calendario se trata como hábil si no es fin de semana. | Es el único calendario provisto. | Cargar el calendario real; riesgo documentado en RIESGOS.md (R-06). |
| S-10 | La cuenta `ci_02` (inscrita el 30-nov-2026) está activa de inmediato; no hay periodo de espera. | El contrato solo habla de `estado`. | Se añadiría una regla de "cuenta nueva" en el caso de uso. |
| S-11 | La repetición de una petición idéntica responde **201** con el cuerpo original (más el encabezado `Idempotent-Replayed: true`). | "Devuelve la respuesta original": mismo código y cuerpo. | Un 200 en repetición rompería clientes que solo aceptan 201. |
| S-12 | Las fechas de las transferencias semilla (2026-12-07…09) son posteriores a la fecha real; las pruebas fijan el reloj en 2026-12-09T15:00Z para trabajar "a esa fecha". | El enunciado trabaja con esas fechas; el reloj inyectado lo permite. | — |
| S-13 | El monto máximo es el cupo disponible; no hay tope adicional por transferencia. | El contrato no define otro. | Nueva regla en `CreateTransfer`. |
| S-14 | Local se usó Node 22 (el instalado); `engines` pide `>=20`. | Es el entorno disponible; no se usan APIs exclusivas de Node 22. | — |

## Decisiones
### D-01 Stack y estructura del repositorio
- **Tema:** stack
- **Contexto:** hay que entregar servicio y pantalla en 120 min, defendibles de memoria.
- **Alternativas consideradas:** (a) TypeScript + Express 5 + React 18/Vite + PrimeReact (el stack que ya domino); (b) NestJS + Next.js (más estructura, más tiempo de configuración y más magia que explicar); (c) Fastify + Svelte (mejor rendimiento bruto, menor dominio).
- **Decisión:** elegí (a): un solo repositorio con `backend/`, `frontend/` y scripts en la raíz.
- **Por qué:** el rendimiento pedido (p95 ≤ 300 ms) lo cumple con holgura (ver D-21); el costo de cambiar de stack era mayor que cualquier ganancia. Fijé PrimeReact en la versión 10 porque la 11 exige React 19.
- **Consecuencias y trade-offs:** dos `node_modules`; un solo repositorio facilita la revisión. Fijé `@testing-library/jest-dom` en la versión 6 porque la 8 exige Vitest 5 y rompía `npm ci`, y quité dependencias sin uso (`class-transformer`, `loglevel`). Express 5 propaga errores síncronos y asíncronos al manejador central sin envoltorios.
- **Dónde se ve:** `backend/package.json`, `frontend/package.json`.

### D-02 Arquitectura limpia con puertos
- **Tema:** arquitectura
- **Contexto:** las reglas (día contable, cupo, idempotencia) deben poder probarse sin HTTP ni base de datos, y el motor de persistencia puede cambiar (en producción sería otra base).
- **Alternativas consideradas:** (a) capas hexagonales `domain/{model,gateway,usecase}` + `infrastructure/{adapters,entry-points}`; (b) controladores gruesos con SQL directo (rápido pero las reglas quedan mezcladas con HTTP); (c) servicios con ORM.
- **Decisión:** elegí (a). El dominio no importa Express, SQLite ni class-validator; solo recibe puertos (`Clock`, `BankCalendar`, `TransferRepository`, `CustomerRepository`, `SessionStore`) por constructor (tsyringe).
- **Por qué:** cada regla tiene un archivo y una prueba con su ID (RN-xx). Permite fijar el reloj y cambiar SQLite por PostgreSQL tocando un adaptador.
- **Consecuencias y trade-offs:** más archivos que un CRUD directo; el beneficio es testabilidad y claridad para quien mantenga el código.
- **Dónde se ve:** `backend/app/src/domain/`, `backend/app/src/config/Container.ts`.

### D-03 Persistencia: SQLite con better-sqlite3
- **Tema:** datos
- **Contexto:** el enunciado pide "el motor que elijas" y exige atomicidad con peticiones simultáneas.
- **Alternativas consideradas:** (a) SQLite (better-sqlite3); (b) repositorio en memoria; (c) PostgreSQL en contenedor.
- **Decisión:** elegí (a), con archivo o `:memory:` según `DB_PATH`.
- **Por qué:** da transacciones reales, restricciones (`PRIMARY KEY`, `CHECK`, FK), índices y plan de consulta verificable, sin servicios externos para el evaluador. Una instalación sin problemas (<2 min) hizo innecesario el plan B en memoria. PostgreSQL es lo correcto en producción pero añade Docker y configuración que no aportan a este corte.
- **Consecuencias y trade-offs:** `better-sqlite3` 13 trae binarios precompilados dentro del paquete (`prebuilds/`), pero `npm ci` intentaba compilarlo con node-gyp (exige Visual Studio en Windows). Lo detecté instalando desde un clon limpio; `backend/.npmrc` con `ignore-scripts=true` evita la compilación y usa el binario incluido (verificado: `npm ci` + 67 pruebas en verde en un clon limpio). Un solo proceso escritor; para varias instancias hay que pasar a PostgreSQL (`SELECT … FOR UPDATE`/aislamiento serializable). El puerto `TransferRepository` aísla ese cambio. Se documenta como R-01.
- **Dónde se ve:** `infrastructure/adapters/sqlite/`.

### D-04 El día contable se calcula al escribir y se guarda en la transferencia
- **Tema:** datos / rendimiento
- **Contexto:** la tabla de producción tiene 38 millones de filas (+1,2 M/mes) y un cliente empresarial tiene más de 380.000 en su histórico. En el incidente `validarCupo` tardó ≈ 3,5–4,0 s solo para empresariales.
- **Alternativas consideradas:** (a) guardar `accounting_day` y un índice `(customer_id, accounting_day, status, amount)`; (b) calcular el día desde `created_at` en cada consulta (no sargable, recorre el histórico del cliente); (c) una tabla de contadores diarios por cliente.
- **Decisión:** elegí (a).
- **Por qué:** el cupo es una suma sobre ≤ 1.500 filas del día (cota de negocio del segmento empresarial), resuelta por un **índice cubriente** sin leer la tabla; el costo no depende del histórico. (c) añade una segunda fuente de verdad que hay que mantener cuando ACH rechaza una transferencia. Medido: p95 ≈ 13 ms con 1,18 M de filas y 381.500 del cliente más exigente.
- **Consecuencias y trade-offs:** el día contable queda congelado al crear; si cambia el calendario no se recalcula (R-06). Las filas históricas migradas necesitan un relleno de `accounting_day` (R-05).
- **Dónde se ve:** `sqlite/Database.ts`, `scripts/perf.ts`, `backend/tests/api/transfers.test.ts`.

### D-05 Verificar el cupo e insertar, en una sola transacción
- **Tema:** patrón / concurrencia
- **Contexto:** dos peticiones simultáneas con claves distintas pueden, cada una, ver cupo suficiente y juntas excederlo (condición de carrera "check-then-act").
- **Alternativas consideradas:** (a) `BEGIN IMMEDIATE` con todo el trabajo síncrono dentro; (b) mutex en memoria por cliente (no protege con varias instancias); (c) control optimista con reintento.
- **Decisión:** elegí (a). `runAtomically` ejecuta lectura de idempotencia, validación de cuenta, suma de cupo, inserción y guardado de la respuesta en una transacción.
- **Por qué:** SQLite toma el bloqueo de escritura al inicio, así que nadie intercala. Si algo falla, todo se revierte: no queda una transferencia sin su registro de idempotencia. Pruebas: 20 peticiones simultáneas con la misma clave crean una; 10 de 1.000.000 con claves distintas contra 3.500.000 de cupo crean exactamente 3.
- **Consecuencias y trade-offs:** el trabajo dentro de la transacción es síncrono (el puerto lo expresa así); en PostgreSQL pasaría a ser asíncrono con bloqueo de fila del cliente.
- **Dónde se ve:** `SqliteTransferRepository.runAtomically`, `CreateTransfer`.

### D-06 Idempotencia: huella del cuerpo + respuesta guardada
- **Tema:** patrón / integración
- **Contexto:** el contrato exige repetir la misma clave con el mismo cuerpo → respuesta original; con otro cuerpo → 409. Es la defensa del incidente.
- **Alternativas consideradas:** (a) tabla `idempotency(customer_id, key, fingerprint, receipt)` con `PRIMARY KEY (customer_id, key)`; (b) columna única en `transfers` (no guarda la respuesta original ni distingue cuerpos); (c) caché en memoria (se pierde al reiniciar y no sirve con varias instancias).
- **Decisión:** elegí (a). La huella es SHA-256 del cuerpo **normalizado** (cuenta, monto, descripción recortada). Se evalúa **antes** de cuenta y cupo para que una repetición nunca falle por su propio efecto (p. ej. consumir el cupo y luego dar `CUPO_EXCEDIDO`).
- **Por qué:** la restricción única de base de datos sigue protegiendo aunque dos instancias compitan; la respuesta se guarda en la misma transacción que la transferencia.
- **Consecuencias y trade-offs:** la tabla crece con cada transferencia (política de retención: R-04). Los errores no se guardan (S-06). No es una entidad de negocio nueva (el enunciado pide solo `CuentaInscrita` y `Transferencia`): es un registro técnico del contrato `Idempotency-Key`. La alternativa de guardar la clave, la huella y el cupo resultante como columnas de `transfers` con `UNIQUE (customer_id, idempotency_key)` también es válida; preferí la tabla aparte para no mezclar datos del protocolo HTTP con la transferencia y poder purgarla por antigüedad sin tocar el histórico contable.
- **Dónde se ve:** `CreateTransfer.resolveReplay`, `helper/fingerprint.ts`.

### D-07 Orden de las validaciones
- **Tema:** diseño
- **Decisión:** autenticación → cuerpo/encabezados (400) → repetición de clave (201/409) → cuenta del cliente (404) → cuenta activa (422) → cupo (422).
- **Por qué:** una cuenta de otro cliente responde **404**, no 422, para no revelar que existe (ci_07). El 401 va antes de validar el cuerpo para no dar información a quien no se autenticó.
- **Dónde se ve:** `Authentication`, `CreateTransferDto`, `CreateTransfer`; pruebas de las solicitudes de ejemplo.

### D-08 Reloj inyectado
- **Tema:** pruebas / diseño
- **Alternativas consideradas:** `Date.now()` directo con `jest.useFakeTimers` (frágil con better-sqlite3 y supertest) o puerto `Clock`.
- **Decisión:** puerto `Clock`; `SystemClock` en producción y `FixedClock` en pruebas.
- **Por qué:** el enunciado lo exige y el día contable depende del instante exacto (19:59 vs 20:00).
- **Dónde se ve:** `domain/gateway/Clock.ts`, `tests/helpers/environment.ts`.

### D-09 Día contable: algoritmo
- **Tema:** diseño
- **Decisión:** se desplaza el instante −5 h (Colombia no usa horario de verano), se toma la fecha y la hora; si es hábil (lunes–viernes y no festivo) y hora < 20 → esa fecha; en cualquier otro caso, el siguiente día hábil, con un tope de 15 días de búsqueda (si el calendario es inválido lanza `InvalidCalendarError` en vez de ciclar).
- **Alternativas:** `Intl.DateTimeFormat` con zona `America/Bogota` (depende de la base de zonas del runtime; para UTC−5 fijo es innecesario) o una librería de fechas (dependencia extra).
- **Por qué:** es O(1) en la práctica, sin dependencias y verificable. 11 casos borde probados: 19:59 vs 20:00, festivo, sábado/domingo, viernes tras el corte, cambio de año, tr_9002 y tr_9003.
- **Dónde se ve:** `AccountingDayCalculator`, `tests/domain/AccountingDayCalculator.test.ts`.

### D-10 Sesión de 5 minutos en el servidor
- **Tema:** seguridad
- **Contexto:** la sesión "la controla el servidor, que responde 401".
- **Decisión:** `SessionStore` (puerto) en memoria con la última actividad por token; cada petición autenticada la renueva (ventana deslizante); más de 5 min → 401 y se descarta (S-02, S-03).
- **Por qué:** cumple lo pedido sin añadir endpoints. En producción el almacén sería compartido (Redis) y el token lo emitiría un proveedor de identidad.
- **Dónde se ve:** `AuthenticateRequest`, `InMemorySessionStore`.

### D-11 Validación en el borde con DTO
- **Tema:** seguridad
- **Decisión:** `CreateTransferDto.create(body, key)` copia solo los campos conocidos (S-05), recorta espacios (RN-10), valida con class-validator (entero ≥ 1.000, UUID, patrón del id de cuenta, descripción) y traduce a `InvalidDataError` con `campos` por campo, con los nombres del contrato (`monto`, `cuentaInscritaId`, …).
- **Alternativas:** validar a mano en el controlador (duplicación) o Zod (otra librería; el proyecto de referencia usa class-validator).
- **Por qué:** nada sin validar llega al dominio; el patrón es el que ya domino.
- **Dónde se ve:** `entry-points/dto/CreateTransferDto.ts`.

### D-12 Convención de idioma y capa anticorrupción
- **Tema:** proceso / arquitectura
- **Contexto:** la empresa exige código en inglés; el enunciado exige un contrato HTTP en español y 5 archivos con nombre en español.
- **Decisión:** código interno (archivos, clases, funciones, variables, tablas, nombres de pruebas) en **inglés**; documentación, comentarios y mensajes al usuario en **español**; el contrato de 4.2 (rutas, campos JSON, códigos de error) **literal en español**. Un presentador (`Presenters.ts`) y el DTO traducen entre ambos mundos; el glosario español → inglés está en `docs/01-contexto-negocio.md`.
- **Por qué:** manda el enunciado en lo que es contrato; cambiar nombres internos no afecta a los consumidores.
- **Dónde se ve:** `Presenters.ts`, `CreateTransferDto.ts`, `ErrorHandler.ts`.

### D-13 Manejo de errores y datos sensibles
- **Tema:** seguridad
- **Decisión:** clases de error propias (`name`, `Object.setPrototypeOf`, `cause`) con `code` del contrato; un único manejador las traduce a `{ codigo, mensaje[, campos | cupoDisponible] }`. Lo inesperado responde 500 `ERROR_INTERNO` genérico (sin stack ni causa) y se registra solo el **tipo** del error. El número de cuenta completo existe solo en el dominio/SQLite y se enmascara en el presentador de salida; el log de acceso registra método, ruta, estado, duración e id de cliente, nunca token, cuerpo ni cuentas.
- **Alternativas:** devolver el mensaje de la excepción (filtra detalles internos).
- **Dónde se ve:** `ErrorHandler.ts`, `Tracing.ts`, pruebas RN-11 y RN-12.

### D-14 Cabeceras y superficie HTTP
- **Tema:** seguridad
- **Decisión:** `helmet`; CORS con lista de orígenes (`CORS_ORIGIN`, por defecto el front local) y solo `GET`/`POST`; límite de cuerpo de 4 kB (un cuerpo roto o grande responde 400 `DATOS_INVALIDOS`); `Cache-Control: no-store` en todas las respuestas; `X-Request-Id` para correlación; documentación OpenAPI en `/docs`. Sin endpoints de negocio extra: `/docs` es solo documentación del contrato y se puede retirar del montaje en producción sin afectar nada.
- **Dónde se ve:** `config/Server.ts`.

### D-15 Frontend: composición manual en lugar de tsyringe
- **Tema:** arquitectura
- **Contexto:** el proyecto de referencia usa tsyringe también en front.
- **Alternativas:** tsyringe (necesita `emitDecoratorMetadata`, que esbuild/Vite no emite sin plugin adicional) o inyección manual en `config/ioc.ts` + props.
- **Decisión:** la hice manual. El puerto `TransferGateway` se pasa a `<App>`; las pruebas inyectan un doble.
- **Por qué:** misma inversión de dependencias sin una dependencia que exige configuración extra.
- **Dónde se ve:** `frontend/src/config/ioc.ts`.

### D-16 Idempotency-Key por intención, en memoria
- **Tema:** patrón / seguridad
- **Contexto:** causa raíz del incidente (ver INCIDENTE.md): el cliente de la versión 1 enviaba una clave nueva en cada reintento.
- **Alternativas:** (a) `IntentKey` en memoria: una clave por intención (cuenta+monto+descripción), reutilizada en cada reintento y renovada solo al tener éxito o al cambiar los datos; (b) clave por petición (es el defecto de la v1); (c) guardarla en `sessionStorage` (sobrevive a una recarga pero el enunciado prohíbe guardar datos de la transferencia en storage).
- **Decisión:** elegí (a). Además, tras un resultado **incierto** (sin respuesta, red caída, 5xx) el formulario se bloquea y solo ofrece "Reintentar" (misma clave y mismo cuerpo) o "Cancelar", para que nadie cambie el monto bajo la misma clave ni genere otra transferencia sin saber si la primera salió.
- **Consecuencias:** si la persona recarga la página durante un resultado incierto pierde la clave; debe revisar sus movimientos (se le indica) — R-03.
- **Dónde se ve:** `IntentKey.ts`, `useTransferScreen.ts`, `RetryPanel.tsx`; pruebas "should keep the SAME key on retry…".

### D-17 Errores sin cuerpo y tiempo de espera del cliente
- **Tema:** diseño
- **Contexto:** en la v1 un 504 del gateway sin cuerpo produjo `TypeError … 'mensaje'` y ocultó el estado real.
- **Decisión:** `HttpTransferGateway` convierte cualquier fallo (red, tiempo de espera de 10 s, 4xx/5xx con o sin JSON, HTML) en un `ApiFailure` con `kind`, `status`, `code`, `fields` y `isAmbiguous`; nunca lee propiedades de un cuerpo que puede no existir. `fetch` con `credentials: "omit"`.
- **Dónde se ve:** `HttpTransferGateway.ts`, `tests/gateway.test.ts`.

### D-18 Sesión de 5 min frente a 6 min 40 s de lectores de pantalla (WCAG 2.2.1)
- **Tema:** accesibilidad
- **Contexto:** el formulario toma en promedio 1:50, pero 6:40 con lector de pantalla; la sesión vence a los 5 min. Es una trampa de "tiempo ajustable" (WCAG 2.2.1, nivel A).
- **Alternativas:** (a) aviso al minuto 4 con botón "Seguir en sesión" que renueva la sesión consultando `GET /v1/cuentas-inscritas`, y al vencer, mensaje con "Reiniciar sesión" **conservando los datos del formulario**; (b) subir el vencimiento del servidor (no se puede: es un requisito); (c) desactivar el vencimiento (viola el requisito).
- **Decisión:** (a), sin endpoints nuevos. El aviso es un **diálogo modal** (`<dialog>` nativo abierto con `showModal()` y `role="alertdialog"`, patrón WAI-ARIA APG): el fondo queda inerte, el foco va a la acción y queda atrapado en el diálogo, y Esc ejecuta la acción en lugar de dejar la sesión sin decidir. Descarté un aviso en línea con `role="alert"` (no obliga a responder y el foco puede quedar en el formulario) y el `Dialog` de PrimeReact (reimplementa en JavaScript lo que el navegador ya da con `showModal()`).
- **Dónde se ve:** `useSessionWarning.ts`, `SessionNotice.tsx`; pruebas de sesión.

### D-19 Formulario: Formik + Yup con las reglas del servidor
- **Tema:** diseño / pruebas
- **Decisión:** el esquema Yup repite las reglas de RN-10 (entero ≥ 1.000, descripción ≤ 100 sin caracteres de control) y además valida el cupo ya conocido; el servidor sigue siendo la autoridad y sus errores (`campos`, `CUPO_EXCEDIDO`) se muestran junto al campo y actualizan el cupo mostrado. Montos en texto con `inputMode="numeric"` (se aceptan puntos de miles; sin decimales), formateados con `Intl` en pesos sin decimales.
- **Alternativas:** `<input type="number">` (acepta `e`, decimales y cambia con la rueda del mouse; peor con lectores de pantalla).
- **Dónde se ve:** `TransferForm.tsx`, `amount.ts`.

### D-20 Accesibilidad y datos sensibles en la UI
- **Tema:** accesibilidad / seguridad
- **Decisión:** etiquetas asociadas, ayuda y error enlazados con `aria-describedby`, `aria-invalid`, `role="alert"`, foco movido al resumen del error y al título del recibo, foco visible de 3 px, diseño responsive, `lang="es"`, estados de carga/vacío/error. El token se digita en un campo `password` y vive solo en el estado de React; nada de `localStorage`/`sessionStorage`/IndexedDB (una prueba espía las tres). Sin `dangerouslySetInnerHTML`; el número de cuenta nunca llega al navegador completo.
- **Dónde se ve:** `Field.tsx`, `styles.css`, `tests/page.test.tsx`.

### D-21 Rendimiento y sustento para 38 M de filas
- **Tema:** rendimiento
- **Decisión:** POST y GET son O(filas del día del cliente), no O(histórico): índice cubriente + día contable almacenado + sentencias preparadas una vez + sin N+1. Medición (`npm run perf` en `backend/`): 1.181.504 filas totales, 381.500 del cliente empresarial, concurrencia 10, 2.000 solicitudes por endpoint: GET p95 ≈ 11 ms, POST p95 ≈ 13 ms (objetivos 200 y 300 ms). El plan de consulta confirma `SEARCH … USING COVERING INDEX ix_transfers_quota`.
- **Para 38 M y 1,2 M/mes:** el índice crece linealmente pero la consulta no; en PostgreSQL se particionaría por mes de `accounting_day` y se archivaría lo antiguo (R-02).
- **Dónde se ve:** `backend/scripts/perf.ts`.

### D-22 Estrategia de pruebas
- **Tema:** pruebas
- **Decisión:** back: unitarias del dominio (calculadora, cupo, enmascarado) + pruebas de contrato HTTP con supertest sobre SQLite real en memoria (más fiel que mocks para transacciones y restricciones), con reloj fijo y las solicitudes de ejemplo de 4.1, casos borde, concurrencia y errores. Front: Vitest + Testing Library con puerto falso (flujos, reintentos con la misma clave, sesión con temporizadores falsos), adaptador HTTP con `fetch` simulado (sin cuerpo, red, tiempo de espera) y **axe-core** sobre cada estado de la pantalla. Cada prueba cita su regla (RN-xx).
- **Cobertura:** 100 % de sentencias, ramas, funciones y líneas en back y front, exigida con umbrales (`coverageThreshold` en Jest y `thresholds` en Vitest) para que no se degrade. Para llegar ahí no se usaron comentarios de exclusión: se eliminaron ramas inalcanzables (por ejemplo, la suma de cupo siempre devuelve una fila por `COALESCE`) y se probaron los caminos reales que faltaban (401 en la primera carga, error que no es de la API, sesión recuperada tras un 401). Solo se excluye `Customer.ts`, que declara tipos y no tiene código ejecutable.
- **Qué NO probé y por qué:** pruebas visuales automatizadas (capturas comparadas) ni de compatibilidad automatizada entre navegadores; revisión manual solo en el navegador integrado (Chromium), en móvil y escritorio. Tampoco lector de pantalla real (sin tiempo; axe en jsdom no mide contraste, no se midió); pruebas E2E con servidor y navegador; carga con varias instancias; la liquidación ACH (fuera de alcance).
- **Dónde se ve:** `backend/tests/`, `frontend/tests/`, `docs/02-reglas-de-negocio.md` (regla → prueba).

### D-23 Montos como enteros
- **Tema:** datos
- **Decisión:** pesos como `INTEGER`/`number` entero (`Number.isSafeInteger`), `CHECK (amount >= 1000)` en la base; sin decimales en ningún borde.
- **Alternativa descartada:** decimales/`BigInt` (sin centavos en COP; cupos de 300 M caben de sobra en 2^53).

### D-24 Control de versiones y calidad automática
- **Tema:** proceso
- **Decisión:** Conventional Commits en inglés, commits pequeños por hito; ESLint 9 + typescript-eslint (tipado estricto, sin `any`, retornos explícitos) + sonarjs (complejidad cognitiva ≤ 15, sin ternarios anidados) + Prettier; alias de rutas como en el proyecto de referencia.

### D-25 Interfaz con identidad bancaria y cuentas como tarjetas seleccionables
- **Tema:** diseño (UX)
- **Contexto:** la pantalla debe ser clara para transferir dinero (confianza, jerarquía del cupo, confirmación del destino), accesible (WCAG 2.2 AA) y responsive, sin diseño de alta fidelidad propio (el enunciado no lo exige).
- **Alternativas consideradas:** (a) `select` nativo para la cuenta destino (accesible pero oculta datos que la persona necesita verificar); (b) tarjetas de cuenta construidas con `div` y `role="radio"` (más control visual, pero hay que reimplementar teclado y foco); (c) **radios nativos con apariencia de tarjeta** dentro de un `fieldset` con `legend`.
- **Decisión:** (c), más una tarjeta de cupo destacada con barra de progreso (`role="progressbar"` con nombre y valor), un recibo con confirmación visual y una paleta propia de Banco Cordillera (azul marino + verde azulado) con contrastes calculados (texto ≥ 16:1 y ≥ 7:1, acento 5,4:1, error 6:1, bordes de controles 4,8:1 frente al mínimo de 3:1 del criterio 1.4.11; calculados con la fórmula de luminancia relativa de WCAG, no medidos con herramienta). Sin fuentes externas (privacidad y rendimiento) y respetando `prefers-reduced-motion`.
- **Por qué:** los radios nativos dan navegación con flechas, foco y anuncio del lector de pantalla gratis; la tarjeta muestra alias, banco, tipo, número enmascarado y titular, que es lo que la persona debe confirmar antes de mover dinero (el incidente muestra el costo de un error).
- **Consecuencias y trade-offs:** `:has()` para resaltar la tarjeta seleccionada (soportado en Chrome, Edge y Firefox actuales); con muchas cuentas inscritas haría falta buscador o paginación.
- **Dónde se ve:** `AccountPicker.tsx`, `OverviewPanel.tsx`, `ReceiptPanel.tsx`, `Layout.tsx`, `styles.css`.

### D-26 Política de seguridad de contenido (CSP) en el front
- **Tema:** seguridad
- **Contexto:** la competencia de seguridad del cargo pide, en front-end, protección contra XSS, CSP, manejo de sesión y tokens y control de las dependencias que carga el navegador.
- **Alternativas consideradas:** (a) CSP como `<meta>` inyectada solo en el build de producción; (b) cabecera HTTP desde el servidor que sirva el front (lo ideal, pero el despliegue no hace parte de la prueba); (c) sin CSP, confiando solo en el escape de React.
- **Decisión:** (a): `default-src 'self'`, `script-src 'self'`, `connect-src` limitado a la API configurada, `object-src 'none'`, `base-uri` y `form-action 'self'`. `style-src` admite estilos en línea porque PrimeReact los inyecta. No se aplica en desarrollo porque el refresco en caliente de Vite usa un script en línea.
- **Por qué:** si se colara un script, no podría cargarse desde otro origen ni enviar datos a un servidor ajeno. La API ya envía su propia CSP con `helmet`.
- **Consecuencias y trade-offs:** `frame-ancestors` no funciona en `<meta>`: en producción la CSP debe ir como cabecera del servidor web (R-07). Verificado manualmente con `vite preview`: la pantalla carga y opera sin violaciones en consola.
- **Dónde se ve:** `frontend/vite.config.ts` (plugin `content-security-policy`).

### D-27 Cerrar sesión solo en el cliente
- **Tema:** seguridad / diseño
- **Contexto:** en un canal bancario la persona debe poder salir cuando quiera, por ejemplo en un equipo compartido. El contrato de 4.2 no trae un endpoint de cierre y el enunciado pide no agregar endpoints.
- **Alternativas consideradas:** (a) botón «Cerrar sesión» que descarta el token de memoria y vuelve al ingreso; (b) agregar `POST /v1/sesion/cerrar` para invalidar la sesión en el servidor (más completo, pero rompe la restricción del enunciado); (c) no ofrecer cierre y esperar el vencimiento de 5 minutos.
- **Decisión:** elegí (a).
- **Por qué:** cumple la necesidad del usuario sin salirme del contrato. Como el token solo vive en memoria, al descartarlo ya no queda en el navegador.
- **Consecuencias y trade-offs:** la sesión del servidor sigue viva hasta 5 minutos. Con un proveedor de identidad real, el cierre invalidaría el token en el servidor (R-08).
- **Dónde se ve:** `TransferPage.tsx`, `App.tsx`; prueba «should discard the token and return to the login panel…».

### D-28 Reintento manual y no automático
- **Tema:** diseño / riesgo
- **Contexto:** en la v1 el cliente reintentaba solo hasta dos veces ante un 504, y eso multiplicó la carga y los duplicados (INCIDENTE.md).
- **Alternativas consideradas:** (a) reintentos automáticos con espera creciente y la misma clave; (b) un solo reintento automático; (c) ningún reintento automático: mostrar el resultado incierto y que la persona decida.
- **Decisión:** elegí (c).
- **Por qué:** con dinero de por medio prefiero que la persona sepa que el resultado es incierto y decida. Con la misma clave, reintentar ya es seguro, así que lo que ganaba un reintento automático era poco frente al riesgo de presionar un servicio que ya está lento.
- **Consecuencias y trade-offs:** un clic más para el usuario en el caso raro de una falla de red. Si el producto lo pide, (a) se agrega en `useTransferScreen` sin tocar el servidor.

### D-29 Tiempo de espera del cliente de 10 segundos
- **Tema:** diseño
- **Contexto:** el gateway corta a los 3 s con 504; el navegador debe tener su propio límite por si la red se cuelga.
- **Alternativas consideradas:** (a) 10 s; (b) 3 s, igual al gateway (competiría con el 504 y daría errores más confusos); (c) sin límite (la pantalla podría quedarse esperando indefinidamente).
- **Decisión:** elegí (a).
- **Por qué:** es mayor que el corte del gateway, así que normalmente el cliente recibe primero el 504 con información, y solo se activa si la red se cae. En ambos casos el resultado es «incierto» y se reintenta con la misma clave.
- **Dónde se ve:** `REQUEST_TIMEOUT_MS` en `HttpTransferGateway.ts`.

### D-30 Qué prioricé con el tiempo disponible
- **Tema:** proceso
- **Contexto:** 120 minutos para tres partes y un registro de decisiones que pesa tanto como el código.
- **Decisión:** primero las reglas que mueven dinero (día contable, cupo, idempotencia y concurrencia) con sus pruebas, porque un error ahí es el que causó el incidente; después la pantalla; después el análisis y la documentación. Lo visual y los extras (CSP, diálogo modal, cobertura del 100 %) vinieron solo con todo lo obligatorio ya en verde.
- **Alternativa descartada:** construir primero toda la interfaz para mostrar algo visible pronto; si el tiempo se acababa, quedaba lo más riesgoso sin probar.

## Verificación contra el criterio de completitud (sección 10)
| Criterio | Estado | Evidencia |
|---|---|---|
| Parte 1: endpoints según reglas y pruebas con un comando | Cumple | `npm test` (raíz) → 72 pruebas del back en verde, cobertura 100 %; ejemplos de 4.1 en `backend/tests/api/transfers.test.ts`; prueba manual contra el servidor real (GET, POST, repetición idempotente, 401) |
| Parte 2: pantalla contra la API, validación coherente, pruebas | Cumple | 69 pruebas del front en verde, cobertura 100 %; mismas reglas en `CreateTransferDto` y `TransferForm` (D-19); axe-core sin violaciones |
| Parte 3: causa raíz en la capa correcta con evidencia; guía de extensión | Cumple | `INCIDENTE.md` (H1–H7; causa raíz en cliente/contrato, disparador en servicio/datos); `GUIA-EXTENSION.md` |
| DECISIONES.md con alternativas y las tres horas | Cumple | este archivo |
| Verificación no funcional | Cumple | `npm run perf` (rendimiento) y axe-core (accesibilidad) |
| Archivos obligatorios | Cumple | `README.md`, `DECISIONES.md`, `INCIDENTE.md`, `RIESGOS.md`, `GUIA-EXTENSION.md` en la raíz |

## Lo que dejé fuera y por qué
- **Liquidación por ACH y transición de estados** (explícito en 5.1): no se construye.
- **Autenticación real, refresco de tokens y cierre de sesión en el servidor:** el enunciado simula la autenticación. Sí agregué el cierre de sesión en el cliente (D-27).
- **Limitación de tasa (rate limiting) y WAF:** se cubriría en el gateway del banco; se anota en RIESGOS.md (R-07).
- **Paginación del listado de cuentas:** el cliente tiene pocas cuentas inscritas; añadirla agregaría parámetros al contrato.
- **Más endpoints/pantallas** (consultar una transferencia, listar historial): fuera de alcance; habrían ayudado a "confirmar si salió" tras un resultado incierto (R-03).
- **Docker, CI y despliegue:** se piden explícitamente como no esperados.
- **Pruebas automatizadas en Chrome, Edge y Firefox y con lectores de pantalla reales:** las haría con Playwright y una revisión con NVDA; no cabían en el tiempo sin sacrificar las reglas de negocio (ver D-22 y D-30).

## Si tuviera más tiempo
- Endpoint de consulta de transferencia por clave para resolver el resultado incierto sin riesgo.
- PostgreSQL con `SELECT … FOR UPDATE` sobre el cliente y particionado por mes; pruebas de carga con varias instancias.
- Prueba E2E con Playwright en Chrome/Edge/Firefox y revisión con NVDA/JAWS; contraste medido.
- Calendario de festivos cargado desde la fuente oficial y alarma por falta de calendario del año siguiente.
- Retención de la tabla de idempotencia (24–72 h) y métricas (p95, 504, claves repetidas).
