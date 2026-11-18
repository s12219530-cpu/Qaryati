import { authenticateToken } from "../modules/auth/auth.service.js";
import { AppError } from "../utils/AppError.js";

const BEARER_PREFIX = "Bearer ";

/** Requires a valid JWT and sets `req.user = { id, role }`. */
const authenticate = async (req, res, next) => {
  const header = req.headers.authorization;

  if (!header?.startsWith(BEARER_PREFIX)) {
    return next(AppError.unauthorized());
  }

  req.user = await authenticateToken(header.slice(BEARER_PREFIX.length));
  next();
};

/** Must run after `authenticate`. */
const authorize = (...allowedRoles) => (req, res, next) => {
  if (!allowedRoles.includes(req.user?.role)) {
    return next(AppError.forbidden());
  }

  next();
};

export { authenticate, authorize };
