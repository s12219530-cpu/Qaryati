
import test from "node:test";
import assert from "node:assert/strict";
import { searchLocation } from "../src/modules/geocoding/geocoding.service.js";

process.env.NOMINATIM_USER_AGENT =
  "Qaryati-Tests/1.0 (test@example.org)";

test("Geocoding returns coordinates and uses cache", async (t) => {
  let calls = 0;

  t.mock.method(globalThis, "fetch", async () => {
    calls++;

    return {
      ok: true,
      status: 200,
      json: async () => [
        {
          osm_id: 12345,
          display_name: "Test Village, Palestine",
          lat: "32.2205",
          lon: "35.2568",
          type: "village",
        },
      ],
    };
  });

  const first = await searchLocation("Test Village Alpha");
  const second = await searchLocation("Test Village Alpha");

  assert.equal(first.results.length, 1);
  assert.equal(first.results[0].latitude, 32.2205);
  assert.equal(first.results[0].longitude, 35.2568);
  assert.equal(first.cached, false);
  assert.equal(second.cached, true);
  assert.equal(calls, 1);
});

test("Geocoding handles provider rate limiting", async (t) => {
  t.mock.method(globalThis, "fetch", async () => ({
    ok: false,
    status: 429,
  }));

  await assert.rejects(
    () => searchLocation("Test Village Beta"),
    (error) => {
      assert.equal(error.status, 503);
      assert.equal(error.code, "GEOCODING_RATE_LIMITED");
      return true;
    }
  );
});

test("Geocoding retries once after a timeout", async (t) => {
  let calls = 0;

  t.mock.method(globalThis, "fetch", async () => {
    calls++;

    const error = new Error("Request timed out");
    error.name = "TimeoutError";
    throw error;
  });

  await assert.rejects(
    () => searchLocation("Test Village Gamma"),
    (error) => {
      assert.equal(error.status, 504);
      assert.equal(error.code, "GEOCODING_TIMEOUT");
      return true;
    }
  );

  assert.equal(calls, 2);
});

test("Geocoding rejects invalid provider responses", async (t) => {
  t.mock.method(globalThis, "fetch", async () => ({
    ok: true,
    status: 200,
    json: async () => ({ invalid: true }),
  }));

  await assert.rejects(
    () => searchLocation("Test Village Delta"),
    (error) => {
      assert.equal(error.status, 502);
      assert.equal(error.code, "GEOCODING_BAD_RESPONSE");
      return true;
    }
  );
});

// The service depends only on the provider contract, so it can be tested
// (or deployed) with any provider object that has name, attribution, search.
test("Geocoding service works with any provider that meets the contract", async () => {
  const { createGeocodingService } = await import(
    "../src/modules/geocoding/geocoding.service.js"
  );

  const queries = [];
  const fakeProvider = {
    name: "Fake provider",
    attribution: "Test data",
    search: async (query) => {
      queries.push(query);
      return [{ osmId: null, name: query, latitude: 31.9, longitude: 35.2, type: "town" }];
    },
  };

  const service = createGeocodingService({
    provider: fakeProvider,
    config: { maxPending: 5, minIntervalMs: 1, cacheTtlMs: 60000, cacheMaxEntries: 10 },
  });

  const first = await service.searchLocation("  Ramallah   Center ");
  const second = await service.searchLocation("ramallah center");

  assert.equal(first.provider, "Fake provider");
  assert.equal(first.query, "Ramallah Center");
  assert.equal(first.cached, false);
  assert.equal(second.cached, true);
  assert.deepEqual(queries, ["Ramallah Center"]);
});

test("Geocoding service retries a retryable provider failure once", async () => {
  const { createGeocodingService } = await import(
    "../src/modules/geocoding/geocoding.service.js"
  );

  let calls = 0;
  const flakyProvider = {
    name: "Flaky",
    attribution: "",
    search: async () => {
      calls++;
      if (calls === 1) throw Object.assign(new Error("temporary"), { retryable: true });
      return [];
    },
  };

  const service = createGeocodingService({
    provider: flakyProvider,
    config: { maxPending: 5, minIntervalMs: 1, cacheTtlMs: 60000, cacheMaxEntries: 10 },
  });

  const result = await service.searchLocation("Jenin");

  assert.equal(calls, 2);
  assert.deepEqual(result.results, []);
});