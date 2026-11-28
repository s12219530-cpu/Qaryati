import test from "node:test";
import assert from "node:assert/strict";
import { createRateLimiter } from "../src/middleware/rateLimit.js";

process.env.JWT_SECRET ||= "local-test-secret-that-is-long-enough-123";
process.env.CORS_ORIGINS = "http://allowed.example";
process.env.AUTH_RATE_LIMIT_MAX = "3";

// Imported after the variables above are set because config reads them on load.
const { default: app } = await import("../src/app.js");

async function send(path, { method = "GET", headers = {}, body } = {}) {
  const server = app.listen(0);

  try {
    const { port } = server.address();
    const response = await fetch(`http://127.0.0.1:${port}${path}`, {
      method,
      headers: { "Content-Type": "application/json", ...headers },
      body: body && JSON.stringify(body),
    });
    const text = await response.text();
    return { status: response.status, headers: response.headers, body: text && JSON.parse(text) };
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

// ---------- CORS ----------

test("an allowed origin receives CORS headers", async () => {
  const { headers } = await send("/api/v1/governorates/abc", {
    headers: { Origin: "http://allowed.example" },
  });

  assert.equal(headers.get("access-control-allow-origin"), "http://allowed.example");
  assert.match(headers.get("vary"), /Origin/);
});

test("an unknown origin receives no CORS headers", async () => {
  const { headers } = await send("/api/v1/governorates/abc", {
    headers: { Origin: "http://evil.example" },
  });

  assert.equal(headers.get("access-control-allow-origin"), null);
});

test("a preflight from an allowed origin is answered with 204", async () => {
  const { status, headers } = await send("/api/v1/villages", {
    method: "OPTIONS",
    headers: {
      Origin: "http://allowed.example",
      "Access-Control-Request-Method": "POST",
    },
  });

  assert.equal(status, 204);
  assert.match(headers.get("access-control-allow-methods"), /POST/);
  assert.match(headers.get("access-control-allow-headers"), /Authorization/);
});

// ---------- Rate limiting ----------

test("login is limited per client and returns the shared error format", async () => {
  const attempt = () => send("/api/v1/auth/login", { method: "POST", body: {} });

  for (let i = 0; i < 3; i++) {
    assert.equal((await attempt()).status, 400); // reaches validation
  }

  const blocked = await attempt();

  assert.equal(blocked.status, 429);
  assert.equal(blocked.body.error.code, "TOO_MANY_REQUESTS");
  assert.ok(Number(blocked.headers.get("retry-after")) > 0);
});

test("the rate limiter resets after its window", () => {
  let time = 0;
  const limiter = createRateLimiter({ windowMs: 1000, max: 2, now: () => time });
  const req = { ip: "203.0.113.7" };
  const res = { setHeader() {} };

  const run = () => {
    let passed;
    limiter(req, res, (error) => { passed = error; });
    return passed;
  };

  assert.equal(run(), undefined);
  assert.equal(run(), undefined);
  assert.equal(run().status, 429);

  time = 1000;
  assert.equal(run(), undefined);
});

test("the rate limiter counts each client separately", () => {
  const limiter = createRateLimiter({ windowMs: 1000, max: 1, now: () => 0 });
  const res = { setHeader() {} };
  const run = (ip) => {
    let passed;
    limiter({ ip }, res, (error) => { passed = error; });
    return passed;
  };

  assert.equal(run("198.51.100.1"), undefined);
  assert.equal(run("198.51.100.2"), undefined);
  assert.equal(run("198.51.100.1").status, 429);
});