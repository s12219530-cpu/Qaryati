import { Router } from "express";
import * as villageController from "./village.controller.js";
import { authenticate, authorize } from "../../middleware/auth.js";
import { validate } from "../../middleware/validate.js";
import {
  villageIdParamsSchema,
  createVillageSchema,
  updateVillageSchema,
  rejectVillageSchema,
  villageListQuerySchema,
  mySubmissionsQuerySchema,
  reviewQueueQuerySchema,
} from "./village.validation.js";

const router = Router();

const validateId = validate(villageIdParamsSchema, "params");

// ---------- Public: approved villages only ----------

router.get(
  "/",
  validate(villageListQuerySchema, "query"),
  villageController.listVillages
);

// ---------- Any authenticated user ----------

router.get(
  "/mine",
  authenticate,
  validate(mySubmissionsQuerySchema, "query"),
  villageController.listMySubmissions
);

router.post(
  "/",
  authenticate,
  validate(createVillageSchema),
  villageController.submitVillage
);

// ---------- ADMIN: moderation ----------

router.get(
  "/review-queue",
  authenticate,
  authorize("ADMIN"),
  validate(reviewQueueQuerySchema, "query"),
  villageController.listReviewQueue
);

router.patch(
  "/:id/approve",
  authenticate,
  authorize("ADMIN"),
  validateId,
  villageController.approveVillage
);

router.patch(
  "/:id/reject",
  authenticate,
  authorize("ADMIN"),
  validateId,
  validate(rejectVillageSchema),
  villageController.rejectVillage
);

// ---------- Single village ----------

router.get(
  "/:id",
  validateId,
  villageController.getVillage
);

router.patch(
  "/:id",
  authenticate,
  authorize("ADMIN", "EDITOR"),
  validateId,
  validate(updateVillageSchema),
  villageController.updateVillage
);

router.delete(
  "/:id",
  authenticate,
  authorize("ADMIN"),
  validateId,
  villageController.deleteVillage
);

export default router;
