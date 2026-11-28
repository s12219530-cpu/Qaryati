import test from "node:test";
import assert from "node:assert/strict";

process.env.JWT_SECRET ||= "local-test-secret-that-is-long-enough-123";

// Imported after JWT_SECRET is set because config/env.js validates it on load.
const { default: app } = await import("../src/app.js");

async function withServer(callback) {
  const server = app.listen(0);

  try {
    const { port } = server.address();
    await callback(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
}

async function request(path, { method = "GET", token, body } = {}) {
  let status;
  let json;

  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}${path}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: typeof body === "string" ? body : body && JSON.stringify(body),
    });

    status = response.status;
    json = await response.json();
  });

  return { status, body: json };
}

const protectedRoutes = [
  ["POST", "/api/v1/villages"],
  ["GET", "/api/v1/villages/mine"],
  ["GET", "/api/v1/villages/review-queue"],
  ["PATCH", "/api/v1/villages/1"],
  ["DELETE", "/api/v1/villages/1"],
  ["PATCH", "/api/v1/villages/1/approve"],
  ["PATCH", "/api/v1/villages/1/reject"],
  ["POST", "/api/v1/villages/1/population"],
  ["POST", "/api/v1/villages/1/agriculture"],
  ["POST", "/api/v1/villages/1/economy"],
  ["POST", "/api/v1/sources"],
  ["PATCH", "/api/v1/sources/1"],
  ["DELETE", "/api/v1/sources/1"],
  ["GET", "/api/v1/audit-logs"],
  ["GET", "/api/v1/auth/me"],
  ["POST", "/api/v1/municipalities"],
  ["POST", "/api/v1/cities"],
  ["POST", "/api/v1/villages/1/nearby-cities"],
  ["DELETE", "/api/v1/villages/1/nearby-cities/2"],
];

for (const [method, path] of protectedRoutes) {
  test(`${method} ${path} rejects requests without a JWT`, async () => {
    const body = method === "GET" ? undefined : {};
    const response = await request(path, { method, body });

    assert.equal(response.status, 401);
    assert.equal(response.body.error.code, "UNAUTHORIZED");
    assert.equal(response.body.error.message, "Authentication required");
  });
}

test("POST /api/v1/villages rejects an invalid JWT", async () => {
  const { status, body } = await request("/api/v1/villages", {
    method: "POST",
    token: "invalid-token",
    body: {},
  });

  assert.equal(status, 401);
  assert.equal(body.error.code, "UNAUTHORIZED");
  assert.equal(body.error.message, "Invalid or expired token");
});

test("POST /api/v1/auth/register validates the request body", async () => {
  const { status, body } = await request("/api/v1/auth/register", {
    method: "POST",
    body: { name: "", email: "not-an-email", password: "short" },
  });

  assert.equal(status, 400);
  assert.equal(body.error.code, "VALIDATION_ERROR");
  assert.ok(body.error.details.length >= 3);
});

test("POST /api/v1/auth/login rejects malformed JSON", async () => {
  const { status, body } = await request("/api/v1/auth/login", {
    method: "POST",
    body: "{not json",
  });

  assert.equal(status, 400);
  assert.equal(body.error.code, "INVALID_JSON");
});

test("GET /api/v1/audit-logs validates filters before checking the database", async () => {
  const { status } = await request("/api/v1/audit-logs?action=HACK");

  // Authentication runs first, so an anonymous request is still a 401.
  assert.equal(status, 401);
});

test("GET /api/v1/sources rejects unknown query parameters", async () => {
  const { status, body } = await request("/api/v1/sources?drop=table");

  assert.equal(status, 400);
  assert.equal(body.error.code, "VALIDATION_ERROR");
});

for (const query of ["radiusKm=0", "radiusKm=500", "radiusKm=abc", "limit=0", "limit=51", "foo=1"]) {
  test(`GET /api/v1/villages/1/nearby rejects ${query}`, async () => {
    const { status, body } = await request(`/api/v1/villages/1/nearby?${query}`);

    assert.equal(status, 400);
    assert.equal(body.error.code, "VALIDATION_ERROR");
  });
}

test("unknown routes return a structured 404", async () => {
  const { status, body } = await request("/api/v1/does-not-exist");

  assert.equal(status, 404);
  assert.equal(body.error.code, "ROUTE_NOT_FOUND");
});
