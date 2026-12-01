import { randomUUID } from "node:crypto";
import { NextFunction, Request, Response } from "express";
import logger from "@config/Logger";

const NS_PER_MS = 1_000_000;

// Identificador de solicitud + log de acceso sin token, cuerpo ni datos de cuenta (RN-12).
export function tracing(req: Request, res: Response, next: NextFunction): void {
  const start = process.hrtime.bigint();
  const requestId = randomUUID();
  res.locals.requestId = requestId;
  res.setHeader("X-Request-Id", requestId);
  res.setHeader("Cache-Control", "no-store");
  res.on("finish", () => {
    logger.info("request", {
      requestId,
      method: req.method,
      path: req.originalUrl.split("?")[0],
      status: res.statusCode,
      durationMs: Number(process.hrtime.bigint() - start) / NS_PER_MS,
      customerId: res.locals.customer?.id,
    });
  });
  next();
}
