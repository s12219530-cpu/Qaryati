import express from "express";
import { Village_router } from "./modules/villages/village.routes.js";

const app = express();

app.use(express.json());
app.use("/api/v1/villages", Village_router);
app.use("/v1/villages", Village_router);

app.get("/", (req, res) => {
  res.json({ message: "Qaryati API is running successfully" });
});

app.use((req, res) => {
  res.status(404).json({ error: { code: "NOT_FOUND", message: "Route not found" } });
});

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);

  if (error.type === "entity.parse.failed") {
    return res.status(400).json({
      error: { code: "VALIDATION_ERROR", message: "Request body must contain valid JSON" },
    });
  }

  if (error.type === "entity.too.large") {
    return res.status(413).json({
      error: { code: "PAYLOAD_TOO_LARGE", message: "Request body is too large" },
    });
  }

  const expected = Number.isInteger(error.status) && error.status >= 400 && error.status < 500;
  const status = expected ? error.status : 500;

  if (!expected) {
    // Do not log raw database errors, connection strings, or request bodies.
    console.error("Request failed", { method: req.method, status });
  }

  res.status(status).json({
    error: {
      code: expected ? (error.code ?? "REQUEST_ERROR") : "INTERNAL_SERVER_ERROR",
      message: expected ? error.message : "An unexpected error occurred",
    },
  });
});

export { app };
export default app;
