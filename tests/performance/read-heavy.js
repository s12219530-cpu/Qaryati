/**
 * Read-heavy scenario: anonymous visitors browsing and searching villages.
 *
 *   k6 run -e RUN_LABEL=baseline tests/performance/read-heavy.js
 *
 * Traffic mix (per iteration, weighted random):
 *   40%  search by name       GET /villages?search=…
 *   20%  browse/filter/sort   GET /villages?governorateId=…&sortBy=…&page=…
 *   25%  village details      GET /villages/:id
 *   15%  nearby villages      GET /villages/:id/nearby   (raw SQL)
 */
import http from "k6/http";
import { check, sleep } from "k6";
import {
  API,
  pick,
  sampleVillageIds,
  endpointThresholds,
  buildSummary,
} from "./lib/common.js";

const ENDPOINTS = ["search", "browse", "details", "nearby"];

// Partial words people actually type: prefixes, roots, and transliterations.
const SEARCH_TERMS = ["beit", "kafr", "deir", "sahur", "zeit", "bayt", "kufr", "hanina", "burqa", "ein", "umm", "silwad"];

export const options = {
  scenarios: {
    visitors: {
      executor: "ramping-vus",
      startVUs: 0,
      stages: [
        { duration: "20s", target: Number(__ENV.VUS || 50) },
        { duration: __ENV.HOLD || "1m", target: Number(__ENV.VUS || 50) },
        { duration: "10s", target: 0 },
      ],
      gracefulRampDown: "5s",
    },
  },
  thresholds: endpointThresholds(ENDPOINTS, 500),
};

export function setup() {
  return { villageIds: sampleVillageIds() };
}

export default function ({ villageIds }) {
  const roll = Math.random();
  let response;

  if (roll < 0.4) {
    response = http.get(`${API}/villages?search=${pick(SEARCH_TERMS)}&limit=20`, {
      tags: { endpoint: "search" },
    });
  } else if (roll < 0.6) {
    const query = [
      `governorateId=${1 + Math.floor(Math.random() * 16)}`,
      `sortBy=${pick(["englishName", "arabicName", "createdAt"])}`,
      `sortOrder=${pick(["asc", "desc"])}`,
      `page=${1 + Math.floor(Math.random() * 5)}`,
      "limit=20",
    ].join("&");

    response = http.get(`${API}/villages?${query}`, { tags: { endpoint: "browse" } });
  } else if (roll < 0.85) {
    response = http.get(`${API}/villages/${pick(villageIds)}`, {
      tags: { endpoint: "details" },
    });
  } else {
    response = http.get(`${API}/villages/${pick(villageIds)}/nearby?radiusKm=10`, {
      tags: { endpoint: "nearby" },
    });
  }

  check(response, { "status is 200": (r) => r.status === 200 });

  // Short think time: enough to look like users, low enough to load the API.
  sleep(0.2 + Math.random() * 0.3);
}

export const handleSummary = buildSummary("read-heavy", ENDPOINTS);
