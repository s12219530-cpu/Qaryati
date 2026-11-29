import express from "express";
import { fileURLToPath } from "node:url";
import authRoutes from "./modules/auth/auth.routes.js";
import villageRoutes from "./modules/villages/village.routes.js";
import populationRoutes from "./modules/population/population.routes.js";
import agricultureRoutes from "./modules/agriculture/agriculture.routes.js";
import economyRoutes from "./modules/economy/economy.routes.js";
import sourceRoutes from "./modules/sources/source.routes.js";
import auditRoutes from "./modules/audit/audit.routes.js";
import geocodingRoutes from "./modules/geocoding/geocoding.routes.js";
import { notFoundHandler, errorHandler } from "./middleware/errorHandler.js";
import { requestContext } from "./middleware/requestContext.js";
import { createCors } from "./middleware/cors.js";
import { securityConfig } from "./config/security.js";
import alternativeNameRoutes from "./modules/alternativeNames/alternativeName.routes.js";
import historicalEventRoutes from "./modules/historicalEvents/historicalEvent.routes.js";
import heritageRoutes from "./modules/heritage/heritage.routes.js";
import landmarkRoutes from "./modules/landmarks/landmark.routes.js";
import facilityRoutes from "./modules/facilities/facility.routes.js";
import governorateRoutes from "./modules/governorates/governorate.routes.js";
import { municipalities, cities, nearbyCities } from "./modules/geography/geography.routes.js";

const API_PREFIX = "/api/v1";

const app = express();

app.set("trust proxy", securityConfig.trustProxy);

app.use(requestContext);
app.use(createCors(securityConfig.corsOrigins));
app.use(express.json());

// Optional read-only demo page over the public API. It is a static file with
// no server-side logic; the API remains the evaluated product.
app.use("/explorer", express.static(fileURLToPath(new URL("../public/explorer", import.meta.url))));

app.get("/", (req, res) => {
  res.json({ message: "Qaryati API is running successfully" });
});

app.use(`${API_PREFIX}/auth`, authRoutes);
app.use(`${API_PREFIX}/villages`, villageRoutes);
app.use(`${API_PREFIX}/villages/:villageId/population`, populationRoutes);
app.use(`${API_PREFIX}/villages/:villageId/agriculture`, agricultureRoutes);
app.use(`${API_PREFIX}/villages/:villageId/economy`, economyRoutes);
app.use(`${API_PREFIX}/sources`, sourceRoutes);
app.use(`${API_PREFIX}/audit-logs`, auditRoutes);
app.use(`${API_PREFIX}/geocoding`, geocodingRoutes);
app.use(`${API_PREFIX}/villages/:villageId/alternative-names`, alternativeNameRoutes);
app.use(
  `${API_PREFIX}/villages/:villageId/historical-events`,
  historicalEventRoutes,
);
app.use(`${API_PREFIX}/villages/:villageId/heritage`, heritageRoutes);
app.use(`${API_PREFIX}/villages/:villageId/landmarks`, landmarkRoutes);
app.use(`${API_PREFIX}/villages/:villageId/facilities`, facilityRoutes);
app.use(`${API_PREFIX}/governorates`, governorateRoutes);
app.use(`${API_PREFIX}/municipalities`, municipalities);
app.use(`${API_PREFIX}/cities`, cities);
app.use(`${API_PREFIX}/villages/:villageId/nearby-cities`, nearbyCities);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
