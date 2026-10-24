const test = require("node:test");
const assert = require("node:assert/strict");
const { authorize } = require("../src/middleware/auth");

// Helper function to test role permissions
function checkAuthorization(role, allowedRoles) {
  const req = {
    user: {
      id: 1,
      role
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

  authorize(...allowedRoles)(req, res, next);

  return {
    statusCode,
    responseBody,
    nextCalled
  };
}

// POST - Create village
test("VIEWER cannot create villages", () => {
  const result = checkAuthorization("VIEWER", ["ADMIN", "EDITOR"]);

  assert.equal(result.statusCode, 403);
  assert.deepEqual(result.responseBody, {
    success: false,
    message: "Access denied"
  });
  assert.equal(result.nextCalled, false);
});

for (const role of ["ADMIN", "EDITOR"]) {
  test(`${role} is authorized to create villages`, () => {
    const result = checkAuthorization(role, ["ADMIN", "EDITOR"]);

    assert.equal(result.nextCalled, true);
    assert.equal(result.statusCode, undefined);
  });
}

// PATCH - Update village
test("VIEWER cannot update villages", () => {
  const result = checkAuthorization("VIEWER", ["ADMIN", "EDITOR"]);

  assert.equal(result.statusCode, 403);
  assert.equal(result.nextCalled, false);
});

for (const role of ["ADMIN", "EDITOR"]) {
  test(`${role} is authorized to update villages`, () => {
    const result = checkAuthorization(role, ["ADMIN", "EDITOR"]);

    assert.equal(result.nextCalled, true);
    assert.equal(result.statusCode, undefined);
  });
}

// DELETE - Delete village
for (const role of ["VIEWER", "EDITOR"]) {
  test(`${role} cannot delete villages`, () => {
    const result = checkAuthorization(role, ["ADMIN"]);

    assert.equal(result.statusCode, 403);
    assert.equal(result.nextCalled, false);
  });
}

test("ADMIN is authorized to delete villages", () => {
  const result = checkAuthorization("ADMIN", ["ADMIN"]);

  assert.equal(result.nextCalled, true);
  assert.equal(result.statusCode, undefined);
});