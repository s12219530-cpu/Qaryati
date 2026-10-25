import { Router } from "express";
import { authenticate, authorize } from "../../middleware/auth.js";
import * as controller from "./villageRequest.controller.js";

const router = Router();

router.use(authenticate);

// Any authenticated user can submit a village request
router.post("/", controller.submit);

// Users can only see their own requests
router.get("/my", controller.getMy);

// Admin-only routes
router.get("/admin", authorize("ADMIN"), controller.getAdmin);

router.patch(
  "/:id/approve",
  authorize("ADMIN"),
  controller.approve
);

router.patch(
  "/:id/reject",
  authorize("ADMIN"),
  controller.reject
);

export default router;