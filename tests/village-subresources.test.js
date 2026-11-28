import test from "node:test";
import assert from "node:assert/strict";

process.env.JWT_SECRET ||= "local-test-secret-that-is-long-enough-123";

// Imported after JWT_SECRET is set because config/env.js validates it on load.
const { default: app } = await import("../src/app.js");

async function get(path) {
  const server = app.listen(0);

  try {
    const { port } = server.address();
    const response = await fetch(`http://127.0.0.1:${port}${path}`);
    return { status: response.status, body: await response.json() };
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
}

// Population, agriculture, and economy use the shared validate middleware and
// AppError, so invalid IDs are rejected before any database access and the
// response matches the API-wide error format.
const invalidPaths = [
  "/api/v1/villages/abc/population",
  "/api/v1/villages/0/population",
  "/api/v1/villages/1/population/01",
  "/api/v1/villages/abc/agriculture",
  "/api/v1/villages/1/agriculture/-5",
  "/api/v1/villages/abc/economy",
  "/api/v1/villages/1/economy/9999999999",
];

for (const path of invalidPaths) {
  test(`GET ${path} returns the shared validation error`, async () => {
    const { status, body } = await get(path);

    assert.equal(status, 400);
    assert.equal(body.error.code, "VALIDATION_ERROR");
    assert.equal(body.error.message, "Invalid request params");
    assert.ok(Array.isArray(body.error.details));
  });
}