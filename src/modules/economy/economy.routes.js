import { Router } from "express";
import { authenticate, authorize } from "../../middleware/auth.js";
import { validate } from "../../middleware/validate.js";
import * as controller from "./economy.controller.js";
import {
  villageParams,
  activityParams,
  createEconomySchema,
  updateEconomySchema,
} from "./economy.validation.js";

const router = Router({ mergeParams: true });

const validateVillage = validate(villageParams, "params");
const validateItem = validate(activityParams, "params");

// Public routes
router.get("/", validateVillage, controller.getEconomicActivities);

router.get("/:activityId", validateItem, controller.getEconomicActivity);

// ADMIN and EDITOR
router.post(
  "/",
  authenticate,
  authorize("ADMIN", "EDITOR"),
  validateVillage,
  validate(createEconomySchema),
  controller.createEconomicActivity,
);

router.patch(
  "/:activityId",
  authenticate,
  authorize("ADMIN", "EDITOR"),
  validateItem,
  validate(updateEconomySchema),
  controller.updateEconomicActivity,
);

// ADMIN only
router.delete(
  "/:activityId",
  authenticate,
  authorize("ADMIN"),
  validateItem,
  controller.deleteEconomicActivity,
);

export default router;