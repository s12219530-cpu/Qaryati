import { Router } from "express";
import { authenticate, authorize } from "../../middleware/auth.js";
import { validate } from "../../middleware/validate.js";
import * as controller from "./historicalEvent.controller.js";
import {
  villageParams,
  eventParams,
  createEventBody,
  updateEventBody,
  listEventsQuery,
} from "./historicalEvent.validation.js";

const router = Router({ mergeParams: true });

const validateVillage = validate(villageParams, "params");
const validateEvent = validate(eventParams, "params");

router.get(
  "/",
  validateVillage,
  validate(listEventsQuery, "query"),
  controller.listEvents,
);

router.get("/:eventId", validateEvent, controller.getEvent);

router.post(
  "/",
  authenticate,
  authorize("ADMIN", "EDITOR"),
  validateVillage,
  validate(createEventBody),
  controller.createEvent,
);

router.patch(
  "/:eventId",
  authenticate,
  authorize("ADMIN", "EDITOR"),
  validateEvent,
  validate(updateEventBody),
  controller.updateEvent,
);

router.delete(
  "/:eventId",
  authenticate,
  authorize("ADMIN"),
  validateEvent,
  controller.deleteEvent,
);

export default router;