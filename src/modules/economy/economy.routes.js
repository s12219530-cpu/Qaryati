import express from "express";
import * as economyController from "./economy.controller.js";

import {
  requireVillageWriteAccess,
  requireVillageDeleteAccess,
} from "../villages/village.auth.js";

import {
  createEconomySchema,
  updateEconomySchema,
  validateBody,
  validateIds,
} from "./economy.validation.js";

const economyRoutes = express.Router({ mergeParams: true });

economyRoutes.use(validateIds);

// Public routes
economyRoutes.get(
  "/",
  economyController.getEconomicActivities
);

economyRoutes.get(
  "/:activityId",
  validateIds,
  economyController.getEconomicActivity
);

// ADMIN and EDITOR
economyRoutes.post(
  "/",
  ...requireVillageWriteAccess,
  validateBody(createEconomySchema),
  economyController.createEconomicActivity
);

economyRoutes.patch(
  "/:activityId",
  ...requireVillageWriteAccess,
  validateIds,
  validateBody(updateEconomySchema),
  economyController.updateEconomicActivity
);

// ADMIN only
economyRoutes.delete(
  "/:activityId",
  ...requireVillageDeleteAccess,
  validateIds,
  economyController.deleteEconomicActivity
);

export default economyRoutes;