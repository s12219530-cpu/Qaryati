import { Router } from "express";
import { authenticate, authorize } from "../../middleware/auth.js";
import { validate } from "../../middleware/validate.js";
import * as controller from "./alternativeName.controller.js";
import {
  villageParams,
  nameParams,
  createNameBody,
  updateNameBody,
  listNamesQuery,
} from "./alternativeName.validation.js";

const router = Router({ mergeParams: true });

const validateVillage = validate(villageParams, "params");
const validateName = validate(nameParams, "params");

router.get(
  "/",
  validateVillage,
  validate(listNamesQuery, "query"),
  controller.listNames,
);

router.get("/:nameId", validateName, controller.getName);

router.post(
  "/",
  authenticate,
  authorize("ADMIN", "EDITOR"),
  validateVillage,
  validate(createNameBody),
  controller.createName,
);

router.patch(
  "/:nameId",
  authenticate,
  authorize("ADMIN", "EDITOR"),
  validateName,
  validate(updateNameBody),
  controller.updateName,
);

router.delete(
  "/:nameId",
  authenticate,
  authorize("ADMIN"),
  validateName,
  controller.deleteName,
);

export default router;