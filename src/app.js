import express from "express";
import { Village_router } from "./modules/villages/village.routes.js";
import authRoutes from "./routes/auth.js";
import villageRequestRoutes from "./modules/villageRequests/villageRequest.routes.js";

const app = express();

app.use(express.json());

// Authentication routes
app.use("/api/v1/auth", authRoutes);

// Village routes
app.use("/v1/villages", Village_router);

// Village approval requests
app.use("/v1/village-requests", villageRequestRoutes);

app.get("/", (req, res) => {
  res.json({
    message: "Qaryati API is running successfully"
  });
});

export default app;