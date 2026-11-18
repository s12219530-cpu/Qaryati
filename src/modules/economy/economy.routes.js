import express from "express";
import * as economyController from "./economy.controller.js";

import { authenticate, authorize } from "../../middleware/auth.js";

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
  authenticate,
  authorize("ADMIN", "EDITOR"),
  validateBody(createEconomySchema),
  economyController.createEconomicActivity
);

economyRoutes.patch(
  "/:activityId",
  authenticate,
  authorize("ADMIN", "EDITOR"),
  validateIds,
  validateBody(updateEconomySchema),
  economyController.updateEconomicActivity
);

// ADMIN only
economyRoutes.delete(
  "/:activityId",
  authenticate,
  authorize("ADMIN"),
  validateIds,
  economyController.deleteEconomicActivity
);

export default economyRoutes;