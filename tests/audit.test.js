import test from "node:test";
import assert from "node:assert/strict";

process.env.JWT_SECRET ||= "local-test-secret-that-is-long-enough-123";

const { AuditAction, describeChanges } = await import(
  "../src/modules/audit/audit.service.js"
);

const createdAt = new Date("2026-01-01T00:00:00Z");
const village = {
  id: 7,
  englishName: "Beita",
  status: "PENDING",
  rejectionReason: null,
  createdAt,
  updatedAt: createdAt,
};

test("CREATE stores the new record without timestamps", () => {
  assert.deepEqual(describeChanges(AuditAction.CREATE, undefined, village), {
    after: { id: 7, englishName: "Beita", status: "PENDING", rejectionReason: null },
  });
});

test("DELETE stores the removed record without timestamps", () => {
  assert.deepEqual(describeChanges(AuditAction.DELETE, village, undefined), {
    before: { id: 7, englishName: "Beita", status: "PENDING", rejectionReason: null },
  });
});

test("UPDATE stores only the fields that changed", () => {
  const after = {
    ...village,
    englishName: "Beita (updated)",
    updatedAt: new Date("2026-02-01T00:00:00Z"),
  };

  assert.deepEqual(describeChanges(AuditAction.UPDATE, village, after), {
    englishName: { from: "Beita", to: "Beita (updated)" },
  });
});

test("REJECT records the status change and the reason", () => {
  const after = { ...village, status: "REJECTED", rejectionReason: "No sources" };

  assert.deepEqual(describeChanges(AuditAction.REJECT, village, after), {
    status: { from: "PENDING", to: "REJECTED" },
    rejectionReason: { from: null, to: "No sources" },
  });
});

test("included relations are left out of snapshots", () => {
  const record = { id: 3, population: 100, sourceId: 1, source: { id: 1, title: "PCBS" } };

  assert.deepEqual(describeChanges(AuditAction.CREATE, undefined, record), {
    after: { id: 3, population: 100, sourceId: 1 },
  });
});

test("Decimal-like values are compared by their JSON form", () => {
  const decimal = (value) => ({ toJSON: () => value });
  const before = { id: 1, latitude: decimal("32.1") };
  const after = { id: 1, latitude: decimal("32.1") };

  assert.deepEqual(describeChanges(AuditAction.UPDATE, before, after), {});
});
