/**
 * Write-oriented scenario: authenticated users submitting and editing data.
 * Every write runs in a transaction together with its audit-log entry.
 *
 *   k6 run -e RUN_LABEL=baseline tests/performance/write-heavy.js
 *
 * Traffic mix (per iteration, weighted random):
 *   35%  EDITOR updates a village            PATCH /villages/:id
 *   35%  EDITOR adds an agricultural product  POST  /villages/:id/agriculture
 *   30%  VIEWER submits a new village         POST  /villages  (stays PENDING)
 *
 * The run adds rows, so reseed before each measured run to keep results
 * comparable (see tests/performance/README.md).
 */
import http from "k6/http";
import { check, sleep } from "k6";
import {
  API,
  pick,
  login,
  authHeaders,
  sampleVillageIds,
  endpointThresholds,
  buildSummary,
} from "./lib/common.js";

const ENDPOINTS = ["update-village", "add-product", "submit-village"];

export const options = {
  scenarios: {
    contributors: {
      executor: "ramping-vus",
      startVUs: 0,
      stages: [
        { duration: "15s", target: Number(__ENV.VUS || 20) },
        { duration: __ENV.HOLD || "1m", target: Number(__ENV.VUS || 20) },
        { duration: "10s", target: 0 },
      ],
      gracefulRampDown: "5s",
    },
  },
  thresholds: endpointThresholds(ENDPOINTS, 800),
};

export function setup() {
  return {
    editorToken: login("editor@qaryati.local"),
    viewerToken: login("viewer@qaryati.local"),
    villageIds: sampleVillageIds(),
  };
}

export default function ({ editorToken, viewerToken, villageIds }) {
  const roll = Math.random();
  const marker = `${__VU}-${__ITER}`;
  let response;

  if (roll < 0.35) {
    response = http.patch(
      `${API}/villages/${pick(villageIds)}`,
      JSON.stringify({ locationDescription: `Surveyed by load test ${marker}` }),
      { ...authHeaders(editorToken), tags: { endpoint: "update-village" } }
    );
    check(response, { "update is 200": (r) => r.status === 200 });
  } else if (roll < 0.7) {
    response = http.post(
      `${API}/villages/${pick(villageIds)}/agriculture`,
      JSON.stringify({ name: `Load test crop ${marker}` }),
      { ...authHeaders(editorToken), tags: { endpoint: "add-product" } }
    );
    check(response, { "product is 201": (r) => r.status === 201 });
  } else {
    response = http.post(
      `${API}/villages`,
      JSON.stringify({
        arabicName: `قرية اختبار ${marker}`,
        englishName: `Load Test Village ${marker}`,
        governorateId: 1 + Math.floor(Math.random() * 16),
        latitude: 31.5 + Math.random(),
        longitude: 34.9 + Math.random() * 0.6,
      }),
      { ...authHeaders(viewerToken), tags: { endpoint: "submit-village" } }
    );
    check(response, { "submission is 201": (r) => r.status === 201 });
  }

  sleep(0.3 + Math.random() * 0.4);
}

export const handleSummary = buildSummary("write-heavy", ENDPOINTS);
