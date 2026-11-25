import { Router } from "express";
import { authenticate, authorize } from "../../middleware/auth.js";
import { validate } from "../../middleware/validate.js";
import * as controller from "./heritage.controller.js";
import {
  villageParams,
  heritageItemParams,
  createHeritageItemBody,
  updateHeritageItemBody,
  listHeritageItemsQuery,
} from "./heritage.validation.js";

const router = Router({ mergeParams: true });

const validateVillage = validate(villageParams, "params");
const validateItem = validate(heritageItemParams, "params");

router.get(
  "/",
  validateVillage,
  validate(listHeritageItemsQuery, "query"),
  controller.listItems,
);

router.get("/:itemId", validateItem, controller.getItem);

router.post(
  "/",
  authenticate,
  authorize("ADMIN", "EDITOR"),
  validateVillage,
  validate(createHeritageItemBody),
  controller.createItem,
);

router.patch(
  "/:itemId",
  authenticate,
  authorize("ADMIN", "EDITOR"),
  validateItem,
  validate(updateHeritageItemBody),
  controller.updateItem,
);

router.delete(
  "/:itemId",
  authenticate,
  authorize("ADMIN"),
  validateItem,
  controller.deleteItem,
);

export default router;