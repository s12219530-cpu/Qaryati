import app from "./app.js";
import { connectDB, disconnectDB } from "./config/db.js";

const PORT = Number(process.env.PORT ?? 3000);

if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) {
  throw new Error("PORT must be an integer between 1 and 65535");
}

await connectDB();

const server = app.listen(PORT, () => {
  console.log(`Qaryati server is running on http://localhost:${PORT}`);
});

const shutdown = () => {
  server.close(async () => {
    await disconnectDB();
  });
};

process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);
