import cors from "cors";
import express, { Express } from "express";
import helmet from "helmet";
import swaggerUi from "swagger-ui-express";
import { DependencyContainer } from "tsyringe";
import { AuthenticateRequest } from "@use-case/AuthenticateRequest";
import { CreateTransfer } from "@use-case/CreateTransfer";
import { GetRegisteredAccounts } from "@use-case/GetRegisteredAccounts";
import { buildV1Routes } from "@entry-point/controllers/TransferController";
import { authenticate } from "@entry-point/middlewares/Authentication";
import { errorHandler, routeNotFound } from "@entry-point/middlewares/ErrorHandler";
import { tracing } from "@entry-point/middlewares/Tracing";
import { openApiSpec } from "./Swagger";

const BODY_LIMIT = "4kb";
const DEFAULT_ORIGIN = "http://localhost:5173";

export function buildServer(container: DependencyContainer): Express {
  const app = express();
  app.use(tracing);
  app.use(helmet());
  app.use(
    cors({
      origin: (process.env["CORS_ORIGIN"] ?? DEFAULT_ORIGIN).split(","),
      methods: ["GET", "POST"],
      allowedHeaders: ["Authorization", "Content-Type", "Idempotency-Key"],
      exposedHeaders: ["Idempotent-Replayed", "X-Request-Id"],
    }),
  );
  app.use("/docs", swaggerUi.serve, swaggerUi.setup(openApiSpec));
  app.use(express.json({ limit: BODY_LIMIT }));
  app.use(
    "/v1",
    authenticate(container.resolve(AuthenticateRequest)),
    buildV1Routes(container.resolve(GetRegisteredAccounts), container.resolve(CreateTransfer)),
  );
  app.use(routeNotFound);
  app.use(errorHandler);
  return app;
}
