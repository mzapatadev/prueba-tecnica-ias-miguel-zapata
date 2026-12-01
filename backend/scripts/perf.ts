import "reflect-metadata";
import { randomUUID } from "node:crypto";
import { AddressInfo } from "node:net";
import { buildContainer } from "@config/Container";
import { buildServer } from "@config/Server";
import { openDatabase } from "@adapter/sqlite/Database";

// Medición no funcional (enunciado sección 7): p95 de POST /v1/transferencias y GET /v1/cuentas-inscritas
// con el cliente empresarial más exigente (más de 380.000 transferencias en su histórico y 1.500 en el día).
const HISTORY_ROWS = 380_000;
const OTHER_CUSTOMERS_ROWS = 800_000;
const TODAY_ROWS = 1_500;
const HISTORY_DAYS = 600;
const REQUESTS = 2_000;
const CONCURRENCY = 10;
const POST_TARGET_MS = 300;
const GET_TARGET_MS = 200;
const P95 = 0.95;
const P50 = 0.5;
const P99 = 0.99;
const MS_PER_DAY = 86_400_000;
const NOW = new Date("2026-12-09T15:00:00Z");
const TOKEN = "tok-pruebas-20931";

function percentile(sorted: number[], p: number): number {
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))] ?? 0;
}

async function measure(total: number, concurrency: number, call: () => Promise<number>): Promise<number[]> {
  const latencies: number[] = [];
  let issued = 0;
  const worker = async (): Promise<void> => {
    while (issued < total) {
      issued++;
      latencies.push(await call());
    }
  };
  await Promise.all(Array.from({ length: concurrency }, worker));
  return latencies.sort((a, b) => a - b);
}

function seedHistory(connection: ReturnType<typeof openDatabase>): void {
  const insert = connection.prepare(
    `INSERT INTO transfers (customer_id, registered_account_id, amount, description, status, created_at, accounting_day)
     VALUES (?, 'ci_07', 1000, NULL, ?, ?, ?)`,
  );
  const day = (offset: number): string => new Date(NOW.getTime() - offset * MS_PER_DAY).toISOString().slice(0, 10);
  connection.transaction(() => {
    for (let i = 0; i < HISTORY_ROWS; i++) {
      insert.run("cli_20931", i % 7 === 0 ? "REJECTED" : "APPLIED", NOW.toISOString(), day(1 + (i % HISTORY_DAYS)));
    }
    for (let i = 0; i < OTHER_CUSTOMERS_ROWS; i++) {
      insert.run(`cli_x${i % 500}`, "APPLIED", NOW.toISOString(), day(i % HISTORY_DAYS));
    }
    for (let i = 0; i < TODAY_ROWS; i++) {
      insert.run("cli_20931", "PENDING", NOW.toISOString(), "2026-12-09");
    }
  })();
}

async function main(): Promise<void> {
  const connection = openDatabase(":memory:");
  const app = buildServer(buildContainer({ clock: { now: () => NOW }, connection }));
  connection.pragma("foreign_keys = OFF");
  seedHistory(connection);
  const total = (connection.prepare("SELECT COUNT(*) AS n FROM transfers").get() as { n: number }).n;
  const plan = connection
    .prepare(
      "EXPLAIN QUERY PLAN SELECT SUM(amount) FROM transfers WHERE customer_id = ? AND accounting_day = ? AND status <> 'REJECTED'",
    )
    .all("cli_20931", "2026-12-09");

  const server = app.listen(0);
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const headers = { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" };
  const timed = async (url: string, init: RequestInit): Promise<number> => {
    const start = performance.now();
    const res = await fetch(url, init);
    await res.arrayBuffer();
    if (res.status >= 500) {
      throw new Error(`unexpected status ${res.status}`);
    }
    return performance.now() - start;
  };

  const getLatencies = await measure(REQUESTS, CONCURRENCY, () => timed(`${base}/v1/cuentas-inscritas`, { headers }));
  const postLatencies = await measure(REQUESTS, CONCURRENCY, () =>
    timed(`${base}/v1/transferencias`, {
      method: "POST",
      headers: { ...headers, "Idempotency-Key": randomUUID() },
      body: JSON.stringify({ cuentaInscritaId: "ci_07", monto: 1000 }),
    }),
  );
  server.close();

  const report = (name: string, values: number[], target: number): string =>
    `${name}: p50=${percentile(values, P50).toFixed(1)}ms p95=${percentile(values, P95).toFixed(1)}ms ` +
    `p99=${percentile(values, P99).toFixed(1)}ms (objetivo p95 <= ${target}ms) -> ` +
    (percentile(values, P95) <= target ? "CUMPLE" : "NO CUMPLE");

  const lines = [
    `Filas en transfers: ${total} | cliente empresarial: ${HISTORY_ROWS + TODAY_ROWS} | concurrencia: ${CONCURRENCY} | solicitudes: ${REQUESTS}`,
    `Plan de la consulta de cupo: ${JSON.stringify(plan)}`,
    report("GET /v1/cuentas-inscritas", getLatencies, GET_TARGET_MS),
    report("POST /v1/transferencias  ", postLatencies, POST_TARGET_MS),
  ];
  process.stdout.write(`${lines.join("\n")}\n`);
}

void main();
