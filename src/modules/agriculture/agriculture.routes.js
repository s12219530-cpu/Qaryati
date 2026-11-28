import { Router } from "express";
import { authenticate, authorize } from "../../middleware/auth.js";
import { validate } from "../../middleware/validate.js";
import * as controller from "./agriculture.controller.js";
import {
  villageParams,
  productParams,
  createAgricultureSchema,
  updateAgricultureSchema,
} from "./agriculture.validation.js";

const router = Router({ mergeParams: true });

const validateVillage = validate(villageParams, "params");
const validateItem = validate(productParams, "params");

// Public routes
router.get("/", validateVillage, controller.getAgriculturalProducts);

router.get("/:productId", validateItem, controller.getAgriculturalProduct);

// ADMIN and EDITOR
router.post(
  "/",
  authenticate,
  authorize("ADMIN", "EDITOR"),
  validateVillage,
  validate(createAgricultureSchema),
  controller.createAgriculturalProduct,
);

router.patch(
  "/:productId",
  authenticate,
  authorize("ADMIN", "EDITOR"),
  validateItem,
  validate(updateAgricultureSchema),
  controller.updateAgriculturalProduct,
);

// ADMIN only
router.delete(
  "/:productId",
  authenticate,
  authorize("ADMIN"),
  validateItem,
  controller.deleteAgriculturalProduct,
);

export default router;