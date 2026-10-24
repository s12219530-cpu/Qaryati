import express from "express";
import * as villageController from "./village.controller.js";
import { requireVillageWriteAccess } from "./village.auth.js";
import {
  createVillageSchema,
  updateVillageSchema,
  validateBody,
  validateId,
} from "./village.validation.js";

const Village_router = express.Router();

Village_router.get("/", villageController.getVillages);
Village_router.get("/:id", validateId, villageController.getVillageById);
Village_router.post("/", requireVillageWriteAccess, validateBody(createVillageSchema), villageController.createVillage);
Village_router.patch("/:id", requireVillageWriteAccess, validateId, validateBody(updateVillageSchema), villageController.updateVillage);
Village_router.delete("/:id", requireVillageWriteAccess, validateId, villageController.deleteVillage);

export { Village_router };
