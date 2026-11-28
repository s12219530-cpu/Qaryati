import "dotenv/config";

/**
 * HTTP security settings. Every value has a safe default and can be
 * overridden in `.env` per environment (development, test, production).
 */

const positiveInteger = (name, fallback) => {
  const raw = process.env[name];
  if (raw === undefined || raw === "") return fallback;

  const value = Number(raw);
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`${name} must be a positive integer`);
  }

  return value;
};

/**
 * Browser origins allowed to call the API, e.g.
 * CORS_ORIGINS="http://localhost:5173,https://qaryati.example".
 * Empty (the default) means no cross-origin access: API clients such as
 * Apidog, curl, and k6 are not browsers and are unaffected.
 */
const corsOrigins = (process.env.CORS_ORIGINS ?? "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

const securityConfig = Object.freeze({
  corsOrigins: Object.freeze(corsOrigins),

  // Login and registration attempts per client IP per window. Slows
  // password guessing and mass account creation.
  authRateLimit: Object.freeze({
    windowMs: positiveInteger("AUTH_RATE_LIMIT_WINDOW_MS", 15 * 60 * 1000),
    max: positiveInteger("AUTH_RATE_LIMIT_MAX", 10),
  }),

  // Number of reverse proxies in front of the API. Needed so req.ip is the
  // real client address and not the proxy's. 0 = the API is reached directly.
  trustProxy: Number(process.env.TRUST_PROXY ?? 0),
});

export { securityConfig };