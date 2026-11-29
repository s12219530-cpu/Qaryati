import app from "./app.js";
import { connectDB, disconnectDB } from "./config/db.js";
import { logger } from "./utils/logger.js";

const PORT = Number(process.env.PORT ?? 3000);

if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) {
  throw new Error("PORT must be an integer between 1 and 65535");
}

await connectDB();

const server = app.listen(PORT, () => {
  logger.info("server_started", { port: PORT, environment: process.env.NODE_ENV ?? "unset" });
});

const shutdown = (signal) => {
  logger.info("server_stopping", { signal });
  server.close(async () => {
    await disconnectDB();
  });
};

process.once("SIGINT", () => shutdown("SIGINT"));
process.once("SIGTERM", () => shutdown("SIGTERM"));