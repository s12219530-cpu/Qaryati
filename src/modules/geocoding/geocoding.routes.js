// JavaScript source code

import { Router } from "express";
import * as geocodingController from "./geocoding.controller.js";
import { validate } from "../../middleware/validate.js";
import { geocodingQuerySchema } from "./geocoding.validation.js";

const router = Router();

router.get(
  "/search",
  validate(geocodingQuerySchema, "query"),
  geocodingController.searchLocation
);

export default router;
