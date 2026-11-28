import test from "node:test";
import assert from "node:assert/strict";
import { translateDbError } from "../src/utils/dbErrors.js";
import { AppError } from "../src/utils/AppError.js";

const dbError = (code) => Object.assign(new Error("database failure"), { code });

test("a unique violation uses the caller's duplicate error", () => {
  const result = translateDbError(dbError("P2002"), {
    duplicate: () => AppError.conflict("EMAIL_TAKEN", "Email taken"),
  });

  assert.ok(result instanceof AppError);
  assert.equal(result.status, 409);
  assert.equal(result.code, "EMAIL_TAKEN");
});

test("a missing record uses the caller's not-found error", () => {
  const result = translateDbError(dbError("P2025"), {
    notFound: () => AppError.notFound("Landmark not found"),
  });

  assert.equal(result.status, 404);
  assert.equal(result.message, "Landmark not found");
});

test("a foreign-key violation defaults to FOREIGN_KEY_CONFLICT", () => {
  const result = translateDbError(dbError("P2003"));

  assert.equal(result.status, 409);
  assert.equal(result.code, "FOREIGN_KEY_CONFLICT");
});

test("a foreign-key violation can be given a resource-specific meaning", () => {
  const result = translateDbError(dbError("P2003"), {
    foreignKey: () => AppError.conflict("SOURCE_IN_USE", "Source in use"),
  });

  assert.equal(result.code, "SOURCE_IN_USE");
});

test("a known code without a handler is returned unchanged", () => {
  const original = dbError("P2002");

  assert.equal(translateDbError(original), original);
});

test("unknown errors are returned unchanged", () => {
  const original = new Error("connection lost");

  assert.equal(translateDbError(original, { notFound: () => AppError.notFound("x") }), original);
});