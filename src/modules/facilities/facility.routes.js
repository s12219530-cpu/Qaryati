import { Router } from "express";
import { authenticate, authorize } from "../../middleware/auth.js";
import { validate } from "../../middleware/validate.js";
import * as controller from "./facility.controller.js";
import {
  villageParams,
  facilityParams,
  createFacilityBody,
  updateFacilityBody,
  listFacilitiesQuery,
} from "./facility.validation.js";

const router = Router({ mergeParams: true });

const validateVillage = validate(villageParams, "params");
const validateFacility = validate(facilityParams, "params");

router.get(
  "/",
  validateVillage,
  validate(listFacilitiesQuery, "query"),
  controller.listFacilities,
);

router.get("/:facilityId", validateFacility, controller.getFacility);

router.post(
  "/",
  authenticate,
  authorize("ADMIN", "EDITOR"),
  validateVillage,
  validate(createFacilityBody),
  controller.createFacility,
);

router.patch(
  "/:facilityId",
  authenticate,
  authorize("ADMIN", "EDITOR"),
  validateFacility,
  validate(updateFacilityBody),
  controller.updateFacility,
);

router.delete(
  "/:facilityId",
  authenticate,
  authorize("ADMIN"),
  validateFacility,
  controller.deleteFacility,
);

export default router;