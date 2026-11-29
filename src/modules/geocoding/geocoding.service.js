import { AppError } from "../../utils/AppError.js";
import { geocodingConfig, getNominatimUserAgent } from "../../config/geocoding.js";
import { createNominatimClient } from "./nominatim.client.js";
import { logger } from "../../utils/logger.js";
/**
 * Provider-independent geocoding: caching, sharing of duplicate in-flight
 * queries, request spacing, a bounded queue, and one retry for transient
 * failures. The provider is passed in, so this code does not depend on
 * Nominatim and can be tested with a fake provider.
 *
 * Cache and request spacing are per process; several instances would need
 * shared coordination (for example Redis) to respect one provider allowance.
 */
const createGeocodingService = ({ provider, config }) => {
  const cache = new Map();
  const inFlight = new Map();

  let queue = Promise.resolve();
  let pending = 0;
  let nextRequestAt = 0;

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  const schedule = (task) => {
    if (pending >= config.maxPending) {
      throw new AppError(503, "GEOCODING_BUSY", "Geocoding service is busy");
    }

    pending++;

    const run = queue.then(async () => {
      const wait = Math.max(0, nextRequestAt - Date.now());
      if (wait > 0) await sleep(wait);

      nextRequestAt = Date.now() + config.minIntervalMs;
      return task();
    });

    queue = run.then(() => undefined, () => undefined);

    return run.finally(() => {
      pending--;
    });
  };

  const getCached = (key) => {
    const entry = cache.get(key);
    if (!entry) return null;

    if (Date.now() >= entry.expiresAt) {
      cache.delete(key);
      return null;
    }

    return { ...entry.data, cached: true };
  };

  const setCached = (key, data) => {
    cache.delete(key);

    if (cache.size >= config.cacheMaxEntries) {
      cache.delete(cache.keys().next().value);
    }

    cache.set(key, { data, expiresAt: Date.now() + config.cacheTtlMs });
  };

  const searchWithRetry = async (query) => {
    try {
      return await schedule(() => provider.search(query));
    } catch (error) {
          if (!error.retryable) throw error;

      logger.warn("geocoding_retry", { provider: provider.name, code: error.code });
      return schedule(() => provider.search(query));
    }
  };

  const searchLocation = async (query) => {
    const normalizedQuery = query.trim().replace(/\s+/g, " ");
    const key = normalizedQuery.toLowerCase();

    const cached = getCached(key);
    if (cached) return cached;

    if (inFlight.has(key)) return inFlight.get(key);

    const task = (async () => {
      const results = await searchWithRetry(normalizedQuery);

      const data = {
        query: normalizedQuery,
        results,
        provider: provider.name,
        attribution: provider.attribution,
        cached: false,
      };

      setCached(key, data);
      return data;
    })();

    inFlight.set(key, task);

    try {
      return await task;
    } finally {
      inFlight.delete(key);
    }
  };

  return { searchLocation };
};

// The application's instance, wired to Nominatim. Swapping the provider only
// changes this line.
const { searchLocation } = createGeocodingService({
  provider: createNominatimClient({
    baseUrl: geocodingConfig.baseUrl,
    timeoutMs: geocodingConfig.timeoutMs,
    getUserAgent: getNominatimUserAgent,
  }),
  config: geocodingConfig,
});

export { createGeocodingService, searchLocation };