import request from "supertest";
import { bearer, createEnvironment, TestEnvironment, TOKEN_ENTERPRISE, TOKEN_INDIVIDUAL } from "../helpers/environment";

const URL = "/v1/cuentas-inscritas";

describe("GET /v1/cuentas-inscritas", () => {
  let env: TestEnvironment;

  beforeEach(() => {
    env = createEnvironment();
  });

  it("RN-09 should return only active accounts with masked number when the customer is authenticated", async () => {
    const res = await request(env.app).get(URL).set("Authorization", bearer(TOKEN_INDIVIDUAL));

    expect(res.status).toBe(200);
    expect(res.body.cuentas.map((c: { id: string }) => c.id)).toEqual(["ci_01", "ci_02"]);
    expect(res.body.cuentas[0]).toEqual({
      id: "ci_01",
      alias: "Arriendo",
      banco: "Banco Andino",
      tipo: "AHORROS",
      numeroEnmascarado: "XXXXXX4821",
      titular: "Laura Méndez Ríos",
    });
  });

  it("RN-12 should never expose the full account number", async () => {
    const res = await request(env.app).get(URL).set("Authorization", bearer(TOKEN_INDIVIDUAL));

    expect(JSON.stringify(res.body)).not.toMatch(/0012004821|4500091377|0012998310/);
  });

  it("RN-02/RN-05 should compute accounting day and available quota excluding rejected transfers", async () => {
    const res = await request(env.app).get(URL).set("Authorization", bearer(TOKEN_INDIVIDUAL));

    // tr_9002 (cae al 9-dic por corte + festivo) + tr_9003 (festivo) = 6.500.000; tr_9004 rechazada libera su monto.
    expect(res.body).toMatchObject({ diaContable: "2026-12-09", cupoDiario: 10_000_000, cupoDisponible: 3_500_000 });
  });

  it("RN-09 should not list accounts of another customer", async () => {
    const res = await request(env.app).get(URL).set("Authorization", bearer(TOKEN_ENTERPRISE));

    expect(res.body.cuentas.map((c: { id: string }) => c.id)).toEqual(["ci_07"]);
    expect(res.body.cupoDisponible).toBe(300_000_000);
  });

  it.each([
    ["without Authorization header", undefined],
    ["with an unknown token", "Bearer tok-desconocido"],
    ["with a non-bearer scheme", "Basic tok-pruebas-10442"],
    ["with an empty bearer token", "Bearer "],
  ])("RN-13 should answer 401 NO_AUTENTICADO %s", async (_name, header) => {
    const pending = request(env.app).get(URL);
    const res = await (header === undefined ? pending : pending.set("Authorization", header));

    expect(res.status).toBe(401);
    expect(res.body.codigo).toBe("NO_AUTENTICADO");
  });

  it("RN-13 should answer 401 when the session is idle for more than 5 minutes", async () => {
    await request(env.app).get(URL).set("Authorization", bearer(TOKEN_INDIVIDUAL));
    env.clock.set("2026-12-09T15:05:01Z");

    const res = await request(env.app).get(URL).set("Authorization", bearer(TOKEN_INDIVIDUAL));

    expect(res.status).toBe(401);
    expect(res.body).toEqual({ codigo: "NO_AUTENTICADO", mensaje: "Sesión vencida por inactividad" });
  });

  it("RN-13 should keep the session alive at exactly 5 minutes and renew it on each request", async () => {
    await request(env.app).get(URL).set("Authorization", bearer(TOKEN_INDIVIDUAL));
    env.clock.set("2026-12-09T15:05:00Z");
    const atLimit = await request(env.app).get(URL).set("Authorization", bearer(TOKEN_INDIVIDUAL));
    env.clock.set("2026-12-09T15:10:00Z");
    const renewed = await request(env.app).get(URL).set("Authorization", bearer(TOKEN_INDIVIDUAL));

    expect([atLimit.status, renewed.status]).toEqual([200, 200]);
  });

  it("RN-13 should open a new session on the next request after an expiration", async () => {
    await request(env.app).get(URL).set("Authorization", bearer(TOKEN_INDIVIDUAL));
    env.clock.set("2026-12-09T16:00:00Z");
    await request(env.app).get(URL).set("Authorization", bearer(TOKEN_INDIVIDUAL));

    const res = await request(env.app).get(URL).set("Authorization", bearer(TOKEN_INDIVIDUAL));

    expect(res.status).toBe(200);
  });

  it("RN-11 should answer { codigo, mensaje } for unknown routes without internal details", async () => {
    const res = await request(env.app).get("/v1/otra-cosa").set("Authorization", bearer(TOKEN_INDIVIDUAL));

    expect(res.status).toBe(404);
    expect(Object.keys(res.body).sort()).toEqual(["codigo", "mensaje"]);
  });
});
