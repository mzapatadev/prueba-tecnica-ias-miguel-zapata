# Mapa de competencias → evidencia

| # | Competencia | Evidencia en el repositorio |
|---|---|---|
| 1 | Diseño de software (18 %) | Arquitectura limpia con puertos (`backend/app/src/domain/gateway`), D-02/D-05/D-06 en `DECISIONES.md`; transacción atómica en `SqliteTransferRepository.runAtomically`; complejidad O(filas del día) (D-04, D-21); front con puerto `TransferGateway`, `IntentKey`, estado de pantalla en `useTransferScreen` |
| 2 | Diagnóstico y resolución de problemas (18 %) | `INCIDENTE.md` (7 hipótesis con evidencia, causa raíz y capa); tabla de supuestos S-01…S-14 |
| 3 | Pruebas y calidad (15 %) | `backend/tests` (72) y `frontend/tests` (66), cobertura 100 % exigida por umbral; reglas RN-xx en `docs/02-reglas-de-negocio.md`; concurrencia, casos borde, axe-core, medición `npm run perf` |
| 4 | Construcción y mantenibilidad (10 %) | ESLint + sonarjs + Prettier, alias, funciones cortas, constantes con nombre; interfaz WCAG 2.2 AA y responsive con tokens de diseño en `styles.css` (D-25); commits pequeños en inglés (`git log`); `GUIA-EXTENSION.md` |
| 5 | Seguridad (10 %) | D-11, D-13, D-14, D-20, D-26 (CSP en el front): validación en el borde, errores sin detalles, `helmet`/CORS/límite de cuerpo, número enmascarado, token en memoria, sin storage |
| 6 | Integración y datos (8 %) | Contrato 4.2 literal + OpenAPI en `/docs`; esquema SQLite con `CHECK`, FK, índice cubriente y `PRIMARY KEY (customer_id, key)`; presentador anticorrupción (D-12) |
| 7 | Gestión de cambios y documentación (8 %) | `README.md`, `DECISIONES.md`, `docs/`, historial de commits |
| 8 | Riesgo técnico (7 %) | `RIESGOS.md` (14 riesgos con probabilidad, impacto, mitigación y verificación) |
| 9 | Coordinación y desarrollo de otros (6 %) | `GUIA-EXTENSION.md`, nombres autoexplicativos y reglas citadas en el código |
