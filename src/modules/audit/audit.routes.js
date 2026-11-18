import { Router } from "express";
import * as auditController from "./audit.controller.js";
import { authenticate, authorize } from "../../middleware/auth.js";
import { validate } from "../../middleware/validate.js";
import { auditLogQuerySchema } from "./audit.validation.js";

const router = Router();

// The audit trail is read-only: entries are only written by the services
// that make the changes, and nobody can edit or delete them through the API.
router.get(
  "/",
  authenticate,
  authorize("ADMIN"),
  validate(auditLogQuerySchema, "query"),
  auditController.listAuditLogs
);

export default router;
