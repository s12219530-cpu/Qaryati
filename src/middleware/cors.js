/**
 * Allow-list CORS. Only origins listed in the configuration receive CORS
 * headers; browsers block every other cross-origin call. Requests without an
 * Origin header (server-to-server clients, Apidog, k6) pass through unchanged.
 */
const ALLOWED_METHODS = "GET,POST,PATCH,DELETE,OPTIONS";
const ALLOWED_HEADERS = "Authorization,Content-Type";
const EXPOSED_HEADERS = "X-Request-Id,Location,Retry-After,RateLimit-Limit,RateLimit-Remaining,RateLimit-Reset";
const PREFLIGHT_MAX_AGE_SECONDS = "600";

const createCors = (allowedOrigins) => {
  const allowed = new Set(allowedOrigins);

  return (req, res, next) => {
    const origin = req.headers.origin;

    // Responses differ by Origin, so shared caches must keep them apart.
    res.vary("Origin");

    if (!origin || !allowed.has(origin)) {
      return next();
    }

    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Access-Control-Expose-Headers", EXPOSED_HEADERS);

    if (req.method === "OPTIONS") {
      res.setHeader("Access-Control-Allow-Methods", ALLOWED_METHODS);
      res.setHeader("Access-Control-Allow-Headers", ALLOWED_HEADERS);
      res.setHeader("Access-Control-Max-Age", PREFLIGHT_MAX_AGE_SECONDS);
      return res.status(204).end();
    }

    return next();
  };
};

export { createCors };