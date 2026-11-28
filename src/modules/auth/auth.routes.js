import { Router } from "express";
import * as authController from "./auth.controller.js";
import { authenticate } from "../../middleware/auth.js";
import { validate } from "../../middleware/validate.js";
import { registerSchema, loginSchema } from "./auth.validation.js";
import { createRateLimiter } from "../../middleware/rateLimit.js";
import { securityConfig } from "../../config/security.js";

const router = Router();

// Separate counters so failed logins do not block registration and vice versa.
const registerLimiter = createRateLimiter(securityConfig.authRateLimit);
const loginLimiter = createRateLimiter(securityConfig.authRateLimit);

router.post("/register", registerLimiter, validate(registerSchema), authController.register);

router.post("/login", loginLimiter, validate(loginSchema), authController.login);

router.get("/me", authenticate, authController.getMe);

export default router;