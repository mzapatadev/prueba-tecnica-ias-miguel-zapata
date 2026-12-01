import request from "supertest";
import {
  bearer,
  createEnvironment,
  newKey,
  TestEnvironment,
  TOKEN_ENTERPRISE,
  TOKEN_ENTERPRISE_2,
  TOKEN_INDIVIDUAL,
} from "../helpers/environment";

const URL = "/v1/transferencias";

function post(env: TestEnvironment, token: string, key: string | undefined, body: unknown): request.Test {
  const pending = request(env.app).post(URL).set("Authorization", bearer(token));
  return (key === undefined ? pending : pending.set("Idempotency-Key", key)).send(body as object);
}

function countTransfers(env: TestEnvironment): number {
  return (env.connection.prepare("SELECT COUNT(*) AS n FROM transfers").get() as { n: number }).n;
}

describe("POST /v1/transferencias - sample requests from the statement", () => {
  let env: TestEnvironment;

  beforeEach(() => {
    env = createEnvironment();
  });

  it("RN-05 should answer 422 CUPO_EXCEDIDO with cupoDisponible 3.500.000 when 7.000.000 to ci_01 exceeds the quota", async () => {
    const res = await post(env, TOKEN_INDIVIDUAL, newKey(), { cuentaInscritaId: "ci_01", monto: 7_000_000 });

    expect(res.status).toBe(422);
    expect(res.body).toMatchObject({ codigo: "CUPO_EXCEDIDO", cupoDisponible: 3_500_000 });
  });

  it("RN-15 should answer 422 CUENTA_INACTIVA when transferring to inactive account ci_03", async () => {
    const res = await post(env, TOKEN_INDIVIDUAL, newKey(), { cuentaInscritaId: "ci_03", monto: 500_000 });

    expect(res.status).toBe(422);
    expect(res.body.codigo).toBe("CUENTA_INACTIVA");
  });

  it("RN-14 should answer 404 CUENTA_NO_ENCONTRADA when the account belongs to another customer (ci_07)", async () => {
    const res = await post(env, TOKEN_INDIVIDUAL, newKey(), { cuentaInscritaId: "ci_07", monto: 100_000 });

    expect(res.status).toBe(404);
    expect(res.body.codigo).toBe("CUENTA_NO_ENCONTRADA");
  });

  it("RN-07 should create a PENDIENTE transfer and update the quota when the request is valid", async () => {
    const res = await post(env, TOKEN_INDIVIDUAL, newKey(), {
      cuentaInscritaId: "ci_01",
      monto: 850_000,
      descripcion: "  Arriendo diciembre ",
    });

    expect(res.status).toBe(201);
    expect(res.body).toEqual({
      id: "tr_9005",
      estado: "PENDIENTE",
      monto: 850_000,
      diaContable: "2026-12-09",
      cupoDisponible: 2_650_000,
    });
    expect(env.connection.prepare("SELECT description FROM transfers WHERE n = 9005").get()).toEqual({
      description: "Arriendo diciembre",
    });
  });

  it("RN-05 should accept exactly the available quota and reject the next peso", async () => {
    const exact = await post(env, TOKEN_INDIVIDUAL, newKey(), { cuentaInscritaId: "ci_01", monto: 3_500_000 });
    const next = await post(env, TOKEN_INDIVIDUAL, newKey(), { cuentaInscritaId: "ci_01", monto: 1_000 });

    expect(exact.status).toBe(201);
    expect(exact.body.cupoDisponible).toBe(0);
    expect(next.body).toMatchObject({ codigo: "CUPO_EXCEDIDO", cupoDisponible: 0 });
  });

  it("RN-02 should count a transfer created after the cut on the next business day quota", async () => {
    env.clock.set("2026-12-09T01:30:00Z");

    const res = await post(env, TOKEN_INDIVIDUAL, newKey(), { cuentaInscritaId: "ci_01", monto: 1_000_000 });

    expect(res.body).toMatchObject({ diaContable: "2026-12-09", cupoDisponible: 2_500_000 });
  });

  it("RN-02 should start a fresh quota on a day without transfers (Monday 14-dic)", async () => {
    env.clock.set("2026-12-12T15:00:00Z");

    const res = await post(env, TOKEN_INDIVIDUAL, newKey(), { cuentaInscritaId: "ci_01", monto: 1_000_000 });

    expect(res.body).toMatchObject({ diaContable: "2026-12-14", cupoDisponible: 9_000_000 });
  });
});

describe("POST /v1/transferencias - validation (RN-10, RN-01, RN-11)", () => {
  let env: TestEnvironment;

  beforeEach(() => {
    env = createEnvironment();
  });

  it.each([
    ["monto below minimum", { cuentaInscritaId: "ci_01", monto: 999 }, "monto"],
    ["monto zero", { cuentaInscritaId: "ci_01", monto: 0 }, "monto"],
    ["monto negative", { cuentaInscritaId: "ci_01", monto: -5000 }, "monto"],
    ["monto with decimals", { cuentaInscritaId: "ci_01", monto: 1500.5 }, "monto"],
    ["monto as string", { cuentaInscritaId: "ci_01", monto: "5000" }, "monto"],
    ["monto missing", { cuentaInscritaId: "ci_01" }, "monto"],
    ["cuentaInscritaId missing", { monto: 5000 }, "cuentaInscritaId"],
    ["cuentaInscritaId with invalid chars", { cuentaInscritaId: "ci_01; DROP", monto: 5000 }, "cuentaInscritaId"],
    ["descripcion too long", { cuentaInscritaId: "ci_01", monto: 5000, descripcion: "x".repeat(101) }, "descripcion"],
    ["descripcion with control chars", { cuentaInscritaId: "ci_01", monto: 5000, descripcion: "a\nb" }, "descripcion"],
    ["descripcion not text", { cuentaInscritaId: "ci_01", monto: 5000, descripcion: 12 }, "descripcion"],
  ])("should answer 400 DATOS_INVALIDOS naming the field when %s", async (_name, body, field) => {
    const res = await post(env, TOKEN_INDIVIDUAL, newKey(), body);

    expect(res.status).toBe(400);
    expect(res.body.codigo).toBe("DATOS_INVALIDOS");
    expect(Object.keys(res.body.campos)).toContain(field);
    expect(countTransfers(env)).toBe(4);
  });

  it("should accept the minimum amount of 1.000", async () => {
    const res = await post(env, TOKEN_INDIVIDUAL, newKey(), { cuentaInscritaId: "ci_01", monto: 1000 });

    expect(res.status).toBe(201);
  });

  it.each([
    ["missing", undefined],
    ["not a UUID", "no-es-uuid"],
  ])("should answer 400 naming Idempotency-Key when it is %s", async (_name, key) => {
    const res = await post(env, TOKEN_INDIVIDUAL, key, { cuentaInscritaId: "ci_01", monto: 5000 });

    expect(res.status).toBe(400);
    expect(Object.keys(res.body.campos)).toEqual(["Idempotency-Key"]);
  });

  it("should answer 400 when the body is not valid JSON", async () => {
    const res = await request(env.app)
      .post(URL)
      .set("Authorization", bearer(TOKEN_INDIVIDUAL))
      .set("Idempotency-Key", newKey())
      .set("Content-Type", "application/json")
      .send("{roto");

    expect(res.status).toBe(400);
    expect(res.body.codigo).toBe("DATOS_INVALIDOS");
    expect(JSON.stringify(res.body)).not.toMatch(/SyntaxError|at /);
  });

  it("should answer 400 when the body exceeds the size limit", async () => {
    const res = await post(env, TOKEN_INDIVIDUAL, newKey(), {
      cuentaInscritaId: "ci_01",
      monto: 5000,
      relleno: "x".repeat(5000),
    });

    expect(res.status).toBe(400);
  });

  it("RN-10 should store a blank description as null", async () => {
    await post(env, TOKEN_INDIVIDUAL, newKey(), { cuentaInscritaId: "ci_01", monto: 5000, descripcion: "   " });

    expect(env.connection.prepare("SELECT description FROM transfers WHERE n = 9005").get()).toEqual({
      description: null,
    });
  });

  it("RN-01 should ignore a customer sent in the body and use the one from the token", async () => {
    const spoofed = await post(env, TOKEN_INDIVIDUAL, newKey(), {
      cuentaInscritaId: "ci_07",
      monto: 5000,
      cliente: "cli_20931",
    });
    const own = await post(env, TOKEN_INDIVIDUAL, newKey(), {
      cuentaInscritaId: "ci_01",
      monto: 5000,
      cliente: "cli_20931",
    });

    expect(spoofed.status).toBe(404);
    expect(own.status).toBe(201);
    expect(env.connection.prepare("SELECT customer_id FROM transfers WHERE n = 9005").get()).toEqual({
      customer_id: "cli_10442",
    });
  });

  it("RN-13 should answer 401 before validating the body when the token is missing", async () => {
    const res = await request(env.app).post(URL).send({});

    expect(res.status).toBe(401);
  });

  it("RN-11 should answer 500 ERROR_INTERNO without internal details when something unexpected fails", async () => {
    env.connection.exec("DROP TABLE idempotency");

    const res = await post(env, TOKEN_INDIVIDUAL, newKey(), { cuentaInscritaId: "ci_01", monto: 5000 });

    expect(res.status).toBe(500);
    expect(res.body).toEqual({ codigo: "ERROR_INTERNO", mensaje: "Error interno del servicio" });
  });
});

describe("POST /v1/transferencias - idempotency and concurrency (RN-07, RN-08)", () => {
  let env: TestEnvironment;

  beforeEach(() => {
    env = createEnvironment();
  });

  it("RN-08 should return the original response without creating another transfer when the key and body repeat", async () => {
    const key = newKey();
    const body = { cuentaInscritaId: "ci_01", monto: 850_000, descripcion: "Arriendo" };

    const first = await post(env, TOKEN_INDIVIDUAL, key, body);
    const second = await post(env, TOKEN_INDIVIDUAL, key, body);

    expect(second.status).toBe(201);
    expect(second.body).toEqual(first.body);
    expect(second.headers["idempotent-replayed"]).toBe("true");
    expect(first.headers["idempotent-replayed"]).toBe("false");
    expect(countTransfers(env)).toBe(5);
  });

  it("RN-08 should treat equivalent bodies (extra spaces, blank description) as the same request", async () => {
    const key = newKey();
    const first = await post(env, TOKEN_INDIVIDUAL, key, { cuentaInscritaId: "ci_01", monto: 5000, descripcion: " " });
    const second = await post(env, TOKEN_INDIVIDUAL, key, { cuentaInscritaId: " ci_01 ", monto: 5000 });

    expect(second.body).toEqual(first.body);
    expect(countTransfers(env)).toBe(5);
  });

  it("RN-08 should answer 409 CLAVE_REUTILIZADA when the same key arrives with a different body", async () => {
    const key = newKey();
    await post(env, TOKEN_INDIVIDUAL, key, { cuentaInscritaId: "ci_01", monto: 5000 });

    const res = await post(env, TOKEN_INDIVIDUAL, key, { cuentaInscritaId: "ci_01", monto: 6000 });

    expect(res.status).toBe(409);
    expect(res.body.codigo).toBe("CLAVE_REUTILIZADA");
    expect(countTransfers(env)).toBe(5);
  });

  it("RN-08 should replay the original response even if the quota was later consumed", async () => {
    const key = newKey();
    const body = { cuentaInscritaId: "ci_01", monto: 3_500_000 };
    const first = await post(env, TOKEN_INDIVIDUAL, key, body);

    const replay = await post(env, TOKEN_INDIVIDUAL, key, body);

    expect(first.status).toBe(201);
    expect(replay.status).toBe(201);
    expect(replay.body).toEqual(first.body);
  });

  it("RN-08 should not store failed attempts: a rejected request can be retried with the same key and a valid body", async () => {
    const key = newKey();
    const rejected = await post(env, TOKEN_INDIVIDUAL, key, { cuentaInscritaId: "ci_01", monto: 7_000_000 });
    const retried = await post(env, TOKEN_INDIVIDUAL, key, { cuentaInscritaId: "ci_01", monto: 1_000_000 });

    expect(rejected.status).toBe(422);
    expect(retried.status).toBe(201);
  });

  it("RN-08 should scope keys per customer: the same key from two customers creates two transfers", async () => {
    const key = newKey();
    const a = await post(env, TOKEN_ENTERPRISE, key, { cuentaInscritaId: "ci_07", monto: 5000 });
    const b = await post(env, TOKEN_ENTERPRISE_2, key, { cuentaInscritaId: "ci_07", monto: 5000 });

    expect(a.status).toBe(201);
    expect(b.status).toBe(404);
  });

  it("RN-08 should create a single transfer when 20 simultaneous requests share key and body", async () => {
    const key = newKey();
    const body = { cuentaInscritaId: "ci_01", monto: 100_000 };

    const responses = await Promise.all(Array.from({ length: 20 }, () => post(env, TOKEN_INDIVIDUAL, key, body)));

    expect(new Set(responses.map(r => r.status))).toEqual(new Set([201]));
    expect(new Set(responses.map(r => (r.body as { id: string }).id)).size).toBe(1);
    expect(countTransfers(env)).toBe(5);
  });

  it("RN-07 should never exceed the quota when simultaneous requests with different keys compete for it", async () => {
    const responses = await Promise.all(
      Array.from({ length: 10 }, () =>
        post(env, TOKEN_INDIVIDUAL, newKey(), { cuentaInscritaId: "ci_01", monto: 1_000_000 }),
      ),
    );

    const created = responses.filter(r => r.status === 201).length;
    const exceeded = responses.filter(r => r.status === 422).length;
    expect([created, exceeded]).toEqual([3, 7]);
    const total = env.connection
      .prepare("SELECT SUM(amount) AS t FROM transfers WHERE accounting_day = '2026-12-09' AND status <> 'REJECTED'")
      .get();
    expect(total).toEqual({ t: 9_500_000 });
  });

  it("RN-08 should enforce uniqueness of (customer, key) at the database level for multi-instance deployments", () => {
    const insert = env.connection.prepare(
      "INSERT INTO idempotency VALUES ('cli_10442', ?, 'h', '{}', '2026-12-09T15:00:00Z')",
    );
    insert.run("k1");

    expect(() => insert.run("k1")).toThrow(/UNIQUE|PRIMARY KEY/);
  });
});
