# Transferir a cuenta inscrita — versión 2 (Banco Cordillera)

Corte vertical (API + pantalla web) del flujo «Transferir a cuenta inscrita», construido desde cero para la prueba técnica DS-FS-20261120-nde8, más el análisis del incidente de la versión 1.

## Contenido del repositorio

| Archivo | Para qué sirve |
|---|---|
| [`DECISIONES.md`](DECISIONES.md) | Supuestos, decisiones con alternativas, lo que se dejó fuera y qué se probó |
| [`INCIDENTE.md`](INCIDENTE.md) | Cronología, hipótesis, causa raíz y prevención del incidente de la v1 |
| [`RIESGOS.md`](RIESGOS.md) | Riesgos técnicos con probabilidad, impacto, mitigación y verificación |
| [`GUIA-EXTENSION.md`](GUIA-EXTENSION.md) | Cómo implementar «programar una transferencia hasta 30 días a futuro» |
| `docs/` | Apoyo: contexto y glosario, reglas de negocio (RN) → código → prueba, competencias |
| `backend/` | API Node/TypeScript (Express 5, SQLite) |
| `frontend/` | Pantalla React 18 + Vite + PrimeReact |

## Requisitos

- Node.js ≥ 20 (probado con 22) y npm ≥ 10. No requiere base de datos externa: SQLite viene embebido (`better-sqlite3`).

## Instalar

```powershell
npm run install:all
```

(equivale a `npm ci` en `backend/` y en `frontend/`.) `backend/.npmrc` desactiva los scripts de instalación: `better-sqlite3` usa el binario precompilado que trae el paquete, así que no hace falta Visual Studio ni compilar nada.

## Ejecutar

Terminal 1 — API en <http://localhost:3000> (documentación OpenAPI en <http://localhost:3000/docs>):

```powershell
cd backend
npm run dev
```

Terminal 2 — pantalla en <http://localhost:5173>:

```powershell
cd frontend
npm run dev
```

Configuración (opcional; ver `backend/.env.example` y `frontend/.env.example`): `PORT`, `DB_PATH` (por defecto `:memory:`, los datos se reinician al arrancar con la semilla del enunciado), `CORS_ORIGIN`, `VITE_API_BASE_URL`.

### Cómo probar la pantalla

La autenticación está simulada. En la pantalla de ingreso digita uno de los tokens del enunciado (el token vive solo en memoria):

| Token | Cliente | Cupo diario |
|---|---|---|
| `tok-pruebas-10442` | cli_10442 (personas) | 10.000.000 |
| `tok-pruebas-20931` | cli_20931 (empresarial) | 300.000.000 |
| `tok-pruebas-31007` | cli_31007 (empresarial) | 300.000.000 |

Nota: la semilla trae transferencias de diciembre de 2026 y el servidor usa la fecha real; para reproducir los ejemplos del enunciado usa las pruebas (reloj fijo en `2026-12-09T15:00Z`).

## Probar (un solo comando)

```powershell
npm test
```

Ejecuta las pruebas del back (Jest + Supertest) y del front (Vitest + Testing Library + axe-core) con cobertura. También por separado: `npm test --prefix backend` y `npm test --prefix frontend`.

Calidad y verificación no funcional:

```powershell
npm run lint
npm run perf
```

`npm run perf` mide el p95 de `POST /v1/transferencias` y `GET /v1/cuentas-inscritas` con 1,18 millones de filas (381.500 del cliente empresarial más exigente) e imprime el plan de la consulta de cupo. La revisión automática de accesibilidad (axe-core) corre dentro de `frontend/tests/page.test.tsx`.

## Contrato de la API (enunciado 4.2)

Todas las rutas exigen `Authorization: Bearer <token>`. Los errores son `{ "codigo", "mensaje" }`.

| Método y ruta | Descripción |
|---|---|
| `GET /v1/cuentas-inscritas` | Cuentas activas del cliente (número enmascarado), `diaContable`, `cupoDiario`, `cupoDisponible` |
| `POST /v1/transferencias` | Crea una transferencia `PENDIENTE`. Encabezado `Idempotency-Key` (UUID) obligatorio. Cuerpo: `{ cuentaInscritaId, monto, descripcion? }` |

| HTTP | `codigo` | Cuándo |
|---|---|---|
| 400 | `DATOS_INVALIDOS` | Cuerpo o encabezados inválidos (incluye `campos`) |
| 401 | `NO_AUTENTICADO` | Token inválido o sesión vencida (> 5 min sin actividad) |
| 404 | `CUENTA_NO_ENCONTRADA` | La cuenta no existe para este cliente |
| 409 | `CLAVE_REUTILIZADA` | Misma `Idempotency-Key` con otro cuerpo |
| 422 | `CUENTA_INACTIVA` | La cuenta no está activa |
| 422 | `CUPO_EXCEDIDO` | El monto supera el cupo disponible (incluye `cupoDisponible`) |

Repetir la misma clave con el mismo cuerpo devuelve la respuesta original (201) sin crear otra transferencia (encabezado `Idempotent-Replayed: true`).

## Arquitectura

```
backend/app/src
  config/                     composición (tsyringe), servidor, OpenAPI, logger
  domain/model|gateway|usecase    reglas puras, puertos y casos de uso
  infrastructure/adapters       SQLite, reloj, calendario, clientes y sesiones en memoria
  infrastructure/entry-points   rutas, DTO, presentadores y middlewares
frontend/src
  domain/                     modelo, puerto TransferGateway, IntentKey, montos
  infrastructure/adapter/api  HttpTransferGateway (fetch)
  presentation/               componentes y hooks (estado de pantalla, aviso de sesión)
```

Convención de idioma: el código interno está en inglés; la documentación, los comentarios y los mensajes al usuario en español; el contrato HTTP del enunciado se respeta literal en español (ver D-12 en `DECISIONES.md`).

## Navegadores y accesibilidad

Diseñado para WCAG 2.2 AA (etiquetas asociadas, errores con `aria-describedby`, foco visible, aviso de sesión) y para Chrome, Edge y Firefox actuales. La verificación automática es axe-core; la revisión con lectores de pantalla y en los tres navegadores **no se hizo** (ver DECISIONES.md D-22 y RIESGOS.md R-09).
