import express from "express";
import request from "supertest";
import { SystemClock } from "@adapter/SystemClock";
import { buildV1Routes } from "@entry-point/controllers/TransferController";
import { errorHandler } from "@entry-point/middlewares/ErrorHandler";
import { CreateTransfer } from "@use-case/CreateTransfer";
import { GetRegisteredAccounts } from "@use-case/GetRegisteredAccounts";

describe("infrastructure edge cases", () => {
  it("should return the current system time from SystemClock", () => {
    const before = Date.now();

    const now = new SystemClock().now().getTime();

    expect(now).toBeGreaterThanOrEqual(before);
    expect(now).toBeLessThanOrEqual(Date.now());
  });

  it("RN-01 should answer 401 when a route is reached without an authenticated customer", async () => {
    const app = express();
    app.use(buildV1Routes({} as GetRegisteredAccounts, {} as CreateTransfer));
    app.use(errorHandler);

    const res = await request(app).get("/cuentas-inscritas");

    expect(res.status).toBe(401);
    expect(res.body.codigo).toBe("NO_AUTENTICADO");
  });
});
