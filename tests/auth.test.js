
import test from "node:test";
import assert from "node:assert/strict";
import app from "../src/app.js";

async function withServer(callback) {
  const server = app.listen(0);

  try {
    const address = server.address();
    const baseUrl = `http://127.0.0.1:${address.port}`;

    await callback(baseUrl);
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => {
        if (error) reject(error);
        else resolve();
      });
    });
  }
}

test("POST /v1/villages rejects requests without JWT", async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/v1/villages`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({})
    });

    const body = await response.json();

    assert.equal(response.status, 401);
    assert.equal(body.success, false);
    assert.equal(body.message, "Authentication required");
  });
});

test("POST /v1/villages rejects invalid JWT", async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/v1/villages`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer invalid-token"
      },
      body: JSON.stringify({})
    });

    const body = await response.json();

    assert.equal(response.status, 401);
    assert.equal(body.success, false);
    assert.equal(body.message, "Invalid or expired token");
  });
});
