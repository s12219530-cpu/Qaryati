// JavaScript source code
const test = require("node:test");
const assert = require("node:assert/strict");
const { authorize } = require("../src/middleware/auth");

test("VIEWER cannot create villages", () => {
  const req = {
    user: {
      id: 1,
      role: "VIEWER"
    }
  };

  let statusCode;
  let responseBody;
  let nextCalled = false;

  const res = {
    status(code) {
      statusCode = code;
      return this;
    },
    json(body) {
      responseBody = body;
      return this;
    }
  };

  const next = () => {
    nextCalled = true;
  };

  authorize("ADMIN", "EDITOR")(req, res, next);

  assert.equal(statusCode, 403);
  assert.deepEqual(responseBody, {
    success: false,
    message: "Access denied"
  });
  assert.equal(nextCalled, false);
});
for (const role of ["ADMIN", "EDITOR"]) {
  test(`${role} is authorized to create villages`, () => {
    const req = {
      user: {
        id: 1,
        role
      }
    };

    let nextCalled = false;
    let statusCalled = false;

    const res = {
      status() {
        statusCalled = true;
        return this;
      },
      json() {
        return this;
      }
    };

    const next = () => {
      nextCalled = true;
    };

    authorize("ADMIN", "EDITOR")(req, res, next);

    assert.equal(nextCalled, true);
    assert.equal(statusCalled, false);
  });
}