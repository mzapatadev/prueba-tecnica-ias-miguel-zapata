import "reflect-metadata";
import "dotenv/config";
import { buildContainer } from "@config/Container";
import logger from "@config/Logger";
import { buildServer } from "@config/Server";
import { SystemClock } from "@adapter/SystemClock";
import { openDatabase } from "@adapter/sqlite/Database";

const DEFAULT_PORT = 3000;
const port = Number(process.env["PORT"] ?? DEFAULT_PORT);
const databasePath = process.env["DB_PATH"] ?? ":memory:";

const app = buildServer(buildContainer({ clock: new SystemClock(), connection: openDatabase(databasePath) }));

app.listen(port, () => {
  logger.info("service started", { port });
});
