
import test from "node:test";
import assert from "node:assert/strict";

process.env.JWT_SECRET ||= "local-test-secret-that-is-long-enough-123";

const { default: app } = await import("../src/app.js");

test("the read-only explorer page is served as HTML", async () => {
  const server = app.listen(0);

  try {
    const { port } = server.address();
    const response = await fetch(`http://127.0.0.1:${port}/explorer/`);
    const html = await response.text();

    assert.equal(response.status, 200);
    assert.match(response.headers.get("content-type"), /text\/html/);
    assert.match(html, /\/api\/v1/);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
