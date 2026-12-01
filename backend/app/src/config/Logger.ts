import winston from "winston";

// Los logs nunca incluyen token, cuerpo ni número de cuenta: solo metadatos operativos (RN-12).
const logger = winston.createLogger({
  level: process.env["LOG_LEVEL"] ?? "info",
  format: winston.format.combine(winston.format.timestamp(), winston.format.json()),
  transports: [new winston.transports.Console()],
  silent: process.env["NODE_ENV"] === "test",
});

export default logger;
