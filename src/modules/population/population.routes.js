import { Router } from "express";
import { authenticate, authorize } from "../../middleware/auth.js";
import { validate } from "../../middleware/validate.js";
import * as controller from "./population.controller.js";
import {
  villageParams,
  recordParams,
  createPopulationSchema,
  updatePopulationSchema,
} from "./population.validation.js";

const router = Router({ mergeParams: true });

const validateVillage = validate(villageParams, "params");
const validateItem = validate(recordParams, "params");

// Public routes
router.get("/", validateVillage, controller.getPopulationHistory);

router.get("/:recordId", validateItem, controller.getPopulationRecord);

// ADMIN and EDITOR
router.post(
  "/",
  authenticate,
  authorize("ADMIN", "EDITOR"),
  validateVillage,
  validate(createPopulationSchema),
  controller.createPopulationRecord,
);

router.patch(
  "/:recordId",
  authenticate,
  authorize("ADMIN", "EDITOR"),
  validateItem,
  validate(updatePopulationSchema),
  controller.updatePopulationRecord,
);

// ADMIN only
router.delete(
  "/:recordId",
  authenticate,
  authorize("ADMIN"),
  validateItem,
  controller.deletePopulationRecord,
);

export default router;