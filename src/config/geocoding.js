import "dotenv/config";

/**
 * Geocoding settings. Each value can be overridden in `.env`; the defaults
 * follow the Nominatim public usage policy (at most one request per second,
 * results cached, an identifying User-Agent).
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

const geocodingConfig = Object.freeze({
  baseUrl: process.env.NOMINATIM_BASE_URL ?? "https://nominatim.openstreetmap.org",
  timeoutMs: positiveInteger("GEOCODING_TIMEOUT_MS", 5000),
  minIntervalMs: positiveInteger("GEOCODING_MIN_INTERVAL_MS", 1100),
  maxPending: positiveInteger("GEOCODING_MAX_PENDING", 10),
  cacheTtlMs: positiveInteger("GEOCODING_CACHE_TTL_MS", 24 * 60 * 60 * 1000),
  cacheMaxEntries: positiveInteger("GEOCODING_CACHE_MAX_ENTRIES", 200),
});

/** Read on each request so a missing value is reported, not fatal at startup. */
const getNominatimUserAgent = () => process.env.NOMINATIM_USER_AGENT?.trim();

export { geocodingConfig, getNominatimUserAgent };