import test from "node:test";
import assert from "node:assert/strict";
import { boundingBox, haversineKm } from "../src/utils/geo.js";

const nablus = { latitude: 32.2211, longitude: 35.2544 };
const jenin = { latitude: 32.4646, longitude: 35.2939 };

test("haversine distance between Nablus and Jenin is about 27 km", () => {
  const distance = haversineKm(nablus, jenin);

  assert.ok(distance > 26.5 && distance < 27.5, `got ${distance}`);
});

test("haversine distance from a point to itself is 0", () => {
  assert.equal(haversineKm(nablus, nablus), 0);
});

test("the bounding box contains every point on the circle's edge", () => {
  const radiusKm = 25;
  const box = boundingBox(nablus.latitude, nablus.longitude, radiusKm);

  // Walk the circle's edge: each point must fall inside the box, otherwise
  // the SQL pre-filter would drop villages that are really in range.
  for (let bearing = 0; bearing < 360; bearing += 1) {
    const point = destination(nablus, radiusKm * 0.9999, bearing);

    assert.ok(point.latitude >= box.minLatitude && point.latitude <= box.maxLatitude);
    assert.ok(point.longitude >= box.minLongitude && point.longitude <= box.maxLongitude);
  }
});

test("the bounding box is not much larger than the circle", () => {
  const box = boundingBox(nablus.latitude, nablus.longitude, 10);

  const north = { latitude: box.maxLatitude, longitude: nablus.longitude };
  const east = { latitude: nablus.latitude, longitude: box.maxLongitude };

  assert.ok(Math.abs(haversineKm(nablus, north) - 10) < 0.01);
  assert.ok(haversineKm(nablus, east) >= 10 && haversineKm(nablus, east) < 10.05);
});

/** Point `distanceKm` from `start` along `bearing` degrees (spherical Earth). */
function destination(start, distanceKm, bearing) {
  const R = 6371.0088;
  const rad = (d) => (d * Math.PI) / 180;
  const deg = (r) => (r * 180) / Math.PI;
  const δ = distanceKm / R;
  const θ = rad(bearing);
  const φ1 = rad(start.latitude);
  const λ1 = rad(start.longitude);

  const φ2 = Math.asin(
    Math.sin(φ1) * Math.cos(δ) + Math.cos(φ1) * Math.sin(δ) * Math.cos(θ)
  );
  const λ2 =
    λ1 +
    Math.atan2(
      Math.sin(θ) * Math.sin(δ) * Math.cos(φ1),
      Math.cos(δ) - Math.sin(φ1) * Math.sin(φ2)
    );

  return { latitude: deg(φ2), longitude: deg(λ2) };
}
