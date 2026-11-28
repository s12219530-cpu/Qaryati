import { AppError } from "../../utils/AppError.js";

/**
 * Nominatim adapter. This is the only file that knows Nominatim's URL,
 * query parameters, headers, and response format. It implements the
 * provider contract the geocoding service depends on:
 *
 *   { name, attribution, search(query) → Promise<Location[]> }
 *
 * where Location is { osmId, name, latitude, longitude, type }. Failures are
 * thrown as AppError; `retryable: true` marks transient ones. Replacing the
 * provider means writing another object with the same contract.
 */

const providerError = (status, code, message, retryable = false) =>
  Object.assign(new AppError(status, code, message), { retryable });

const toLocation = (item) => ({
  osmId: item.osm_id ?? null,
  name: item.display_name ?? "",
  latitude: Number(item.lat),
  longitude: Number(item.lon),
  type: item.type ?? null,
});

const hasCoordinates = (item) =>
  item &&
  item.lat != null &&
  item.lon != null &&
  Number.isFinite(Number(item.lat)) &&
  Number.isFinite(Number(item.lon));

const createNominatimClient = ({ baseUrl, timeoutMs, getUserAgent }) => {
  const search = async (query) => {
    const userAgent = getUserAgent();

    if (!userAgent) {
      throw providerError(
        503,
        "GEOCODING_NOT_CONFIGURED",
        "NOMINATIM_USER_AGENT is not configured",
      );
    }

    const url = new URL("/search", baseUrl);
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
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (cause) {
      const timeout = cause?.name === "TimeoutError" || cause?.name === "AbortError";

      throw timeout
        ? providerError(504, "GEOCODING_TIMEOUT", "Geocoding provider timed out", true)
        : providerError(502, "GEOCODING_UNAVAILABLE", "Geocoding provider is unavailable", true);
    }

    if (response.status === 429) {
      throw providerError(503, "GEOCODING_RATE_LIMITED", "Geocoding provider rate limit reached");
    }

    if (!response.ok) {
      throw providerError(
        502,
        "GEOCODING_PROVIDER_ERROR",
        "Geocoding provider returned an error",
        [500, 502, 503, 504].includes(response.status),
      );
    }

    let body;

    try {
      body = await response.json();
    } catch {
      throw providerError(502, "GEOCODING_BAD_RESPONSE", "Invalid response from geocoding provider");
    }

    if (!Array.isArray(body)) {
      throw providerError(502, "GEOCODING_BAD_RESPONSE", "Unexpected geocoding response");
    }

    return body.filter(hasCoordinates).map(toLocation);
  };

  return Object.freeze({
    name: "OpenStreetMap Nominatim",
    attribution: "© OpenStreetMap contributors",
    search,
  });
};

export { createNominatimClient };