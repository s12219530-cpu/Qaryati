import { Router } from "express";
import * as controller from "./agriculture.controller.js";
import {
  authenticate,
  authorize,
} from "../../middleware/auth.js";
import {
  createAgricultureSchema,
  updateAgricultureSchema,
  validateBody,
  validateIds,
} from "./agriculture.validation.js";

const router = Router({ mergeParams: true });

// Public routes
router.get(
  "/",
  validateIds,
  controller.getAgriculturalProducts
);

router.get(
  "/:productId",
  validateIds,
  controller.getAgriculturalProduct
);

// Protected routes
router.post(
  "/",
  authenticate,
  authorize("ADMIN", "EDITOR"),
  validateIds,
  validateBody(createAgricultureSchema),
  controller.createAgriculturalProduct
);

router.patch(
  "/:productId",
  authenticate,
  authorize("ADMIN", "EDITOR"),
  validateIds,
  validateBody(updateAgricultureSchema),
  controller.updateAgriculturalProduct
);

router.delete(
  "/:productId",
  authenticate,
  authorize("ADMIN"),
  validateIds,
  controller.deleteAgriculturalProduct
);

export default router;