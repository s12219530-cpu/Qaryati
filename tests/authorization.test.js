import test from "node:test";
import assert from "node:assert/strict";

process.env.JWT_SECRET ||= "local-test-secret-that-is-long-enough-123";

const { authorize } = await import("../src/middleware/auth.js");

/** Runs `authorize` for a user with `role` and returns what it passed to next(). */
function runAuthorize(role, allowedRoles) {
  let nextArgument = "not called";

  authorize(...allowedRoles)({ user: { id: 1, role } }, {}, (error) => {
    nextArgument = error;
  });

  return nextArgument;
}

const permissions = [
  { action: "submit villages", allowed: ["ADMIN", "EDITOR", "VIEWER"] },
  { action: "update villages", allowed: ["ADMIN", "EDITOR"] },
  { action: "delete villages", allowed: ["ADMIN"] },
  { action: "approve or reject villages", allowed: ["ADMIN"] },
];

for (const { action, allowed } of permissions) {
  for (const role of ["ADMIN", "EDITOR", "VIEWER"]) {
    const isAllowed = allowed.includes(role);

    test(`${role} ${isAllowed ? "can" : "cannot"} ${action}`, () => {
      const result = runAuthorize(role, allowed);

      if (isAllowed) {
        assert.equal(result, undefined);
      } else {
        assert.equal(result.status, 403);
        assert.equal(result.code, "FORBIDDEN");
      }
    });
  }
}

test("a request without a user is forbidden", () => {
  let nextArgument;

  authorize("ADMIN")({}, {}, (error) => {
    nextArgument = error;
  });

  assert.equal(nextArgument.status, 403);
});
