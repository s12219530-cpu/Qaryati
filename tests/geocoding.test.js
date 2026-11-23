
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
