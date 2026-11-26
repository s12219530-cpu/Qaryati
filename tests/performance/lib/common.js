// Shared helpers for the k6 scenarios. Runs inside k6, not Node.js.
import http from "k6/http";
import { check, fail } from "k6";

export const BASE_URL = (__ENV.BASE_URL || "http://localhost:3000").replace(/\/$/, "");
export const API = `${BASE_URL}/api/v1`;
export const RUN_LABEL = __ENV.RUN_LABEL || "run";

const PASSWORD = __ENV.SEED_PASSWORD || "qaryati-local-123";

export const JSON_HEADERS = { "Content-Type": "application/json" };

export const pick = (items) => items[Math.floor(Math.random() * items.length)];

export const authHeaders = (token) => ({
  headers: { ...JSON_HEADERS, Authorization: `Bearer ${token}` },
});

/** Logs in a seeded user once in setup(); the token is shared by all VUs. */
export function login(email) {
  const response = http.post(
    `${API}/auth/login`,
    JSON.stringify({ email, password: PASSWORD }),
    { headers: JSON_HEADERS, tags: { endpoint: "login" } }
  );

  if (response.status !== 200) {
    fail(`Login failed for ${email}: ${response.status} ${response.body}`);
  }

  return response.json("data.accessToken");
}

/** Ids of approved villages with coordinates, sampled from several pages. */
export function sampleVillageIds(pages = 10) {
  const ids = [];

  for (let page = 1; page <= pages; page++) {
    const response = http.get(`${API}/villages?limit=100&page=${page}`, {
      tags: { endpoint: "setup" },
    });

    check(response, { "setup list is 200": (r) => r.status === 200 });
    ids.push(...response.json("data").map((village) => village.id));
  }

  if (ids.length === 0) fail("No villages found. Seed the database first.");

  return ids;
}

/** Per-endpoint p95 thresholds; also makes k6 report each endpoint separately. */
export function endpointThresholds(endpoints, p95Ms) {
  const thresholds = {
    http_req_failed: ["rate<0.01"],
    http_req_duration: [`p(95)<${p95Ms}`],
  };

  for (const endpoint of endpoints) {
    thresholds[`http_req_duration{endpoint:${endpoint}}`] = [`p(95)<${p95Ms}`];
    thresholds[`http_req_failed{endpoint:${endpoint}}`] = ["rate<0.01"];
  }

  return thresholds;
}

const round = (value) => Math.round(value * 100) / 100;

function metricRow(data, suffix) {
  const duration = data.metrics[`http_req_duration${suffix}`];
  const failed = data.metrics[`http_req_failed${suffix}`];

  if (!duration) return null;

  return {
    avgMs: round(duration.values.avg),
    p95Ms: round(duration.values["p(95)"]),
    maxMs: round(duration.values.max),
    errorRate: failed ? round(failed.values.rate * 100) : 0,
  };
}

/**
 * Writes a compact JSON report to tests/performance/results/ and prints the
 * metrics the course asks for: average, p95, throughput, and error rate.
 */
export function buildSummary(scenario, endpoints) {
  return (data) => {
    const overall = metricRow(data, "");
    const report = {
      scenario,
      label: RUN_LABEL,
      finishedAt: new Date().toISOString(),
      maxVus: data.metrics.vus_max.values.max,
      totalRequests: data.metrics.http_reqs.values.count,
      throughputRps: round(data.metrics.http_reqs.values.rate),
      overall,
      endpoints: Object.fromEntries(
        endpoints.map((endpoint) => [endpoint, metricRow(data, `{endpoint:${endpoint}}`)])
      ),
    };

    const lines = [
      ``,
      `${scenario} — ${RUN_LABEL}`,
      `requests ${report.totalRequests}, throughput ${report.throughputRps} req/s, max VUs ${report.maxVus}`,
      `${"endpoint".padEnd(18)}${"avg ms".padStart(10)}${"p95 ms".padStart(10)}${"max ms".padStart(10)}${"errors %".padStart(10)}`,
      ...[["overall", overall], ...Object.entries(report.endpoints)].map(([name, row]) =>
        row
          ? `${name.padEnd(18)}${String(row.avgMs).padStart(10)}${String(row.p95Ms).padStart(10)}${String(row.maxMs).padStart(10)}${String(row.errorRate).padStart(10)}`
          : `${name.padEnd(18)}  (no requests)`
      ),
      ``,
    ];

    return {
      stdout: lines.join("\n"),
      [`tests/performance/results/${scenario}-${RUN_LABEL}.json`]: JSON.stringify(report, null, 2),
    };
  };
}
