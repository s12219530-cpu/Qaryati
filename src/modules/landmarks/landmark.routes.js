import { Router } from "express";
import { authenticate, authorize } from "../../middleware/auth.js";
import { validate } from "../../middleware/validate.js";
import * as controller from "./landmark.controller.js";
import {
  villageParams,
  landmarkParams,
  createLandmarkBody,
  updateLandmarkBody,
  listLandmarksQuery,
} from "./landmark.validation.js";

const router = Router({ mergeParams: true });

const validateVillage = validate(villageParams, "params");
const validateLandmark = validate(landmarkParams, "params");

router.get(
  "/",
  validateVillage,
  validate(listLandmarksQuery, "query"),
  controller.listLandmarks,
);

router.get("/:landmarkId", validateLandmark, controller.getLandmark);

router.post(
  "/",
  authenticate,
  authorize("ADMIN", "EDITOR"),
  validateVillage,
  validate(createLandmarkBody),
  controller.createLandmark,
);

router.patch(
  "/:landmarkId",
  authenticate,
  authorize("ADMIN", "EDITOR"),
  validateLandmark,
  validate(updateLandmarkBody),
  controller.updateLandmark,
);

router.delete(
  "/:landmarkId",
  authenticate,
  authorize("ADMIN"),
  validateLandmark,
  controller.deleteLandmark,
);

export default router;