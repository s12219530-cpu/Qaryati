
import { AppError } from "../../utils/AppError.js";

const API_URL = "https://nominatim.openstreetmap.org/search";

const CACHE_TTL = 24 * 60 * 60 * 1000;
const MAX_CACHE_SIZE = 200;
const REQUEST_INTERVAL = 1100;
const REQUEST_TIMEOUT = 5000;
const MAX_PENDING = 10;

const cache = new Map();
const inFlight = new Map();

let queue = Promise.resolve();
let pending = 0;
let nextRequestAt = 0;

const sleep = (ms) =>
  new Promise((resolve) => setTimeout(resolve, ms));

function scheduleRequest(task) {
  if (pending >= MAX_PENDING) {
    throw new AppError(
      503,
      "GEOCODING_BUSY",
      "Geocoding service is busy"
    );
  }

  pending++;

  const run = queue.then(async () => {
    const wait = Math.max(0, nextRequestAt - Date.now());

    if (wait > 0) {
      await sleep(wait);
    }

    nextRequestAt = Date.now() + REQUEST_INTERVAL;

    return task();
  });

  queue = run.then(
    () => undefined,
    () => undefined
  );

  return run.finally(() => {
    pending--;
  });
}

function getCached(key) {
  const entry = cache.get(key);

  if (!entry) return null;

  if (Date.now() >= entry.expiresAt) {
    cache.delete(key);
    return null;
  }

  return { ...entry.data, cached: true };
}

function setCached(key, data) {
  cache.delete(key);

  if (cache.size >= MAX_CACHE_SIZE) {
    cache.delete(cache.keys().next().value);
  }

  cache.set(key, {
    data,
    expiresAt: Date.now() + CACHE_TTL,
  });
}

async function requestNominatim(query, userAgent) {
  const url = new URL(API_URL);

  url.searchParams.set("q", query);
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("countrycodes", "ps");
  url.searchParams.set("limit", "3");
  url.searchParams.set("addressdetails", "1");

  let response;

  try {
    response = await fetch(url, {
      headers: {
        "User-Agent": userAgent,
        Accept: "application/json",
        "Accept-Language": "ar,en;q=0.8",
      },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT),
    });
  } catch (cause) {
    const timeout =
      cause?.name === "TimeoutError" ||
      cause?.name === "AbortError";

    const error = new AppError(
      timeout ? 504 : 502,
      timeout ? "GEOCODING_TIMEOUT" : "GEOCODING_UNAVAILABLE",
      timeout
        ? "Geocoding provider timed out"
        : "Geocoding provider is unavailable"
    );

    error.retryable = true;
    throw error;
  }

  if (response.status === 429) {
    throw new AppError(
      503,
      "GEOCODING_RATE_LIMITED",
      "Geocoding provider rate limit reached"
    );
  }

  if (!response.ok) {
    const error = new AppError(
      502,
      "GEOCODING_PROVIDER_ERROR",
      "Geocoding provider returned an error"
    );

    error.retryable = [500, 502, 503, 504].includes(
      response.status
    );

    throw error;
  }

  let locations;

  try {
    locations = await response.json();
  } catch {
    throw new AppError(
      502,
      "GEOCODING_BAD_RESPONSE",
      "Invalid response from geocoding provider"
    );
  }

  if (!Array.isArray(locations)) {
    throw new AppError(
      502,
      "GEOCODING_BAD_RESPONSE",
      "Unexpected geocoding response"
    );
  }

  return locations
    .filter(
      (item) =>
        item &&
        item.lat != null &&
        item.lon != null &&
        Number.isFinite(Number(item.lat)) &&
        Number.isFinite(Number(item.lon))
    )
    .map((item) => ({
      osmId: item.osm_id ?? null,
      name: item.display_name ?? "",
      latitude: Number(item.lat),
      longitude: Number(item.lon),
      type: item.type ?? null,
    }));
}

async function fetchWithRetry(query, userAgent) {
  try {
    return await scheduleRequest(() =>
      requestNominatim(query, userAgent)
    );
  } catch (error) {
    if (!error.retryable) {
      throw error;
    }

    return scheduleRequest(() =>
      requestNominatim(query, userAgent)
    );
  }
}

async function searchLocation(query) {
  const userAgent = process.env.NOMINATIM_USER_AGENT?.trim();

  if (!userAgent) {
    throw new AppError(
      503,
      "GEOCODING_NOT_CONFIGURED",
      "NOMINATIM_USER_AGENT is not configured"
    );
  }

  const normalizedQuery = query.trim().replace(/\s+/g, " ");
  const key = normalizedQuery.toLowerCase();

  const cached = getCached(key);

  if (cached) {
    return cached;
  }

  if (inFlight.has(key)) {
    return inFlight.get(key);
  }

  const task = (async () => {
    const results = await fetchWithRetry(
      normalizedQuery,
      userAgent
    );

    const data = {
      query: normalizedQuery,
      results,
      provider: "OpenStreetMap Nominatim",
      attribution: "© OpenStreetMap contributors",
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
}

export { searchLocation };
