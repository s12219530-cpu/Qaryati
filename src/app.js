import express from "express";
import { Village_router } from "./modules/villages/village.routes.js";
import authRoutes from "./routes/auth.js";
import villageRequestRoutes from "./modules/villageRequests/villageRequest.routes.js";
import populationRoutes from "./modules/population/population.routes.js";
import agricultureRoutes from "./modules/agriculture/agriculture.routes.js";
import economyRoutes from "./modules/economy/economy.routes.js";
const app = express();

app.use(express.json());
app.use("/api/v1/villages/:villageId/agriculture", agricultureRoutes);
app.use(
  "/api/v1/villages/:villageId/economy",
  economyRoutes
);
app.use("/api/v1/villages/:villageId/population", populationRoutes);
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
