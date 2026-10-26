import { Router } from "express";
import * as controller from "./population.controller.js";
import {
  authenticate,
  authorize,
} from "../../middleware/auth.js";
import {
  createPopulationSchema,
  updatePopulationSchema,
  validateBody,
  validateIds,
} from "./population.validation.js";

const router = Router({ mergeParams: true });

router.get(
  "/",
  validateIds,
  controller.getPopulationHistory
);

router.get(
  "/:recordId",
  validateIds,
  controller.getPopulationRecord
);

router.post(
  "/",
  authenticate,
  authorize("ADMIN", "EDITOR"),
  validateIds,
  validateBody(createPopulationSchema),
  controller.createPopulationRecord
);

router.patch(
  "/:recordId",
  authenticate,
  authorize("ADMIN", "EDITOR"),
  validateIds,
  validateBody(updatePopulationSchema),
  controller.updatePopulationRecord
);

router.delete(
  "/:recordId",
  authenticate,
  authorize("ADMIN"),
  validateIds,
  controller.deletePopulationRecord
);

export default router;