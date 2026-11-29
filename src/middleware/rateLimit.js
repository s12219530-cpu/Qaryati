import { AppError } from "../utils/AppError.js";
import { logger } from "../utils/logger.js";
/**
 * Fixed-window rate limiter keyed by client IP. Counts live in this process's
 * memory: simple and dependency-free for a single instance. Several instances
 * would need a shared store (for example Redis) or limits at the gateway.
 */
const createRateLimiter = ({ windowMs, max, now = Date.now }) => {
  const windows = new Map();

  const removeExpired = (time) => {
    for (const [key, entry] of windows) {
      if (entry.resetAt <= time) windows.delete(key);
    }
  };

  return (req, res, next) => {
    const time = now();
    const key = req.ip ?? "unknown";

    let entry = windows.get(key);

    if (!entry || entry.resetAt <= time) {
      if (windows.size > 10_000) removeExpired(time);
      entry = { count: 0, resetAt: time + windowMs };
      windows.set(key, entry);
    }

    entry.count++;

    const resetSeconds = Math.ceil((entry.resetAt - time) / 1000);
    res.setHeader("RateLimit-Limit", String(max));
    res.setHeader("RateLimit-Remaining", String(Math.max(0, max - entry.count)));
    res.setHeader("RateLimit-Reset", String(resetSeconds));

    if (entry.count > max) {
      res.setHeader("Retry-After", String(resetSeconds));
      
      // Only the first rejection per window is logged, so an attack does not
      // flood the logs. The client address is not logged.
      if (entry.count === max + 1) {
        logger.warn("rate_limit_exceeded", {
          requestId: res.locals?.requestId,
          path: req.originalUrl?.split("?")[0],
          limit: max,
        });
      }
      return next(
        new AppError(429, "TOO_MANY_REQUESTS", "Too many attempts; try again later"),
      );
    }

    return next();
  };
};

export { createRateLimiter };