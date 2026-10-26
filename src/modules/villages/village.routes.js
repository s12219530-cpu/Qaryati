import express from "express";
import * as villageController from "./village.controller.js";
import {
  requireVillageWriteAccess,
  requireVillageDeleteAccess,
} from "./village.auth.js";
import {
  createVillageSchema,
  updateVillageSchema,
  validateBody,
  validateId,
  validateVillageQuery,
} from "./village.validation.js";

const Village_router = express.Router();

// Public routes
Village_router.get(
  "/",
  validateVillageQuery,
  villageController.getVillages
);

Village_router.get(
  "/:id",
  validateId,
  villageController.getVillageById
);

// Protected routes
Village_router.post(
  "/",
  ...requireVillageWriteAccess,
  validateBody(createVillageSchema),
  villageController.createVillage
);

Village_router.patch(
  "/:id",
  ...requireVillageWriteAccess,
  validateId,
  validateBody(updateVillageSchema),
  villageController.updateVillage
);

Village_router.delete(
  "/:id",
  ...requireVillageDeleteAccess,
  validateId,
  villageController.deleteVillage
);

export { Village_router };