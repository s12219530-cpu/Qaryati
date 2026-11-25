import { Router } from "express";
import { validate } from "../../middleware/validate.js";
import * as controller from "./governorate.controller.js";
import {
  governorateParams,
  listGovernoratesQuery,
} from "./governorate.validation.js";

const router = Router();

router.get(
  "/",
  validate(listGovernoratesQuery, "query"),
  controller.listGovernorates,
);

router.get(
  "/:governorateId",
  validate(governorateParams, "params"),
  controller.getGovernorate,
);

export default router;