import { Router } from "express";
import * as sourceController from "./source.controller.js";
import { authenticate, authorize } from "../../middleware/auth.js";
import { validate } from "../../middleware/validate.js";
import {
  sourceIdParamsSchema,
  createSourceSchema,
  updateSourceSchema,
  sourceListQuerySchema,
} from "./source.validation.js";

const router = Router();

const validateId = validate(sourceIdParamsSchema, "params");

// ---------- Public ----------

router.get(
  "/",
  validate(sourceListQuerySchema, "query"),
  sourceController.listSources
);

router.get(
  "/:id",
  validateId,
  sourceController.getSource
);

// ---------- ADMIN and EDITOR ----------

router.post(
  "/",
  authenticate,
  authorize("ADMIN", "EDITOR"),
  validate(createSourceSchema),
  sourceController.createSource
);

router.patch(
  "/:id",
  authenticate,
  authorize("ADMIN", "EDITOR"),
  validateId,
  validate(updateSourceSchema),
  sourceController.updateSource
);

// ---------- ADMIN ----------

router.delete(
  "/:id",
  authenticate,
  authorize("ADMIN"),
  validateId,
  sourceController.deleteSource
);

export default router;
