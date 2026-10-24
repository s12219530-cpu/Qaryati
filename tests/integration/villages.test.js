import assert from "node:assert/strict";
import { after, before, test } from "node:test";

// Every database operation is mocked below. Never load a real database URL.
process.env.DATABASE_URL = "postgresql://test:test@127.0.0.1:1/qaryati_test";
process.env.NODE_ENV = "test";
const writeToken = "qaryati-test-write-token-01234567890123456789";
process.env.VILLAGE_WRITE_TOKEN = writeToken;

const { default: app } = await import("../../src/app.js");
const { prisma } = await import("../../src/config/db.js");

let server;
let baseUrl;

before(async () => {
  server = app.listen(0, "127.0.0.1");
  await new Promise((resolve, reject) => {
    server.once("listening", resolve);
    server.once("error", reject);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server) {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
      server.closeAllConnections();
    });
  }
  await prisma.$disconnect();
});

const validVillage = {
  arabicName: "بيرزيت",
  englishName: "Birzeit",
  governorateId: 1,
};

const prismaError = (code) => Object.assign(new Error("Private database details"), { code });

function mockDatabase(t, initialVillages = []) {
  // Prisma's lazy proxy has no concrete method descriptors for mock.method.
  // Replace only the model delegates, then restore them after each test.
  const originalVillage = prisma.village;
  const originalGovernorate = prisma.governorate;
  const unexpectedDatabaseCall = () => { throw new Error("Unexpected database access in test"); };
  prisma.village = Object.fromEntries(
    ["findMany", "findUnique", "create", "update", "delete"].map((method) => [method, unexpectedDatabaseCall]),
  );
  prisma.governorate = { findUnique: unexpectedDatabaseCall };
  t.after(() => {
    prisma.village = originalVillage;
    prisma.governorate = originalGovernorate;
  });
  const villages = new Map(initialVillages.map((village) => [village.id, { ...village }]));
  let nextId = Math.max(0, ...villages.keys()) + 1;
  const delegates = {
    findMany: t.mock.method(prisma.village, "findMany", async () => [...villages.values()]),
    findUnique: t.mock.method(prisma.village, "findUnique", async ({ where }) => villages.get(where.id) ?? null),
    create: t.mock.method(prisma.village, "create", async ({ data }) => {
      const village = { id: nextId++, ...data };
      villages.set(village.id, village);
      return village;
    }),
    update: t.mock.method(prisma.village, "update", async ({ where, data }) => {
      if (!villages.has(where.id)) throw prismaError("P2025");
      const village = { ...villages.get(where.id), ...data };
      villages.set(where.id, village);
      return village;
    }),
    delete: t.mock.method(prisma.village, "delete", async ({ where }) => {
      if (!villages.has(where.id)) throw prismaError("P2025");
      const village = villages.get(where.id);
      villages.delete(where.id);
      return village;
    }),
    governorate: t.mock.method(prisma.governorate, "findUnique", async ({ where }) => (
      [1, 2].includes(where.id) ? { id: where.id } : null
    )),
  };
  return { villages, ...delegates };
}

async function request(method, path, body, token = writeToken) {
  const headers = body === undefined ? {} : { "Content-Type": "application/json" };
  if (["POST", "PATCH", "DELETE"].includes(method) && token !== null) {
    headers.Authorization = `Bearer ${token}`;
  }
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  assert.match(response.headers.get("content-type") ?? "", /^application\/json\b/i);
  return { response, text, body: text ? JSON.parse(text) : null };
}

function assertError(result, status) {
  assert.equal(result.response.status, status, result.text);
  assert.equal(typeof result.body.error.code, "string");
  assert.equal(typeof result.body.error.message, "string");
}

function assertNoDatabaseCalls(database) {
  for (const delegate of Object.values(database)) {
    if (delegate.mock) assert.equal(delegate.mock.callCount(), 0);
  }
}

test("write endpoints reject missing or invalid credentials before database access", async (t) => {
  const database = mockDatabase(t);
  for (const method of ["POST", "PATCH", "DELETE"]) {
    const path = method === "POST" ? "/api/v1/villages" : "/api/v1/villages/1";
    for (const token of [null, "incorrect-token"]) {
      const result = await request(method, path, method === "DELETE" ? undefined : validVillage, token);
      assertError(result, 401);
      assert.equal(result.body.error.code, "UNAUTHORIZED");
    }
  }
  assertNoDatabaseCalls(database);
});

test("write endpoints stay disabled without a sufficiently long configured token", async (t) => {
  const database = mockDatabase(t);
  t.after(() => { process.env.VILLAGE_WRITE_TOKEN = writeToken; });
  for (const configuredToken of [undefined, "short-token"]) {
    if (configuredToken === undefined) delete process.env.VILLAGE_WRITE_TOKEN;
    else process.env.VILLAGE_WRITE_TOKEN = configuredToken;
    for (const method of ["POST", "PATCH", "DELETE"]) {
      const path = method === "POST" ? "/api/v1/villages" : "/api/v1/villages/1";
      const result = await request(method, path, method === "DELETE" ? undefined : validVillage);
      assertError(result, 503);
      assert.equal(result.body.error.code, "WRITE_ACCESS_NOT_CONFIGURED");
    }
  }
  assertNoDatabaseCalls(database);
});

test("villages can be created, read, partially updated, and deleted over HTTP", async (t) => {
  mockDatabase(t);

  const created = await request("POST", "/api/v1/villages", {
    ...validVillage,
    englishName: "  Birzeit  ",
    nameOrigin: "Historical name",
    locationDescription: "North of Ramallah",
    historicalOverview: "Village history",
    latitude: 31.97,
    longitude: 35.19,
    elevation: -10,
    landArea: 0,
  });
  assert.equal(created.response.status, 201, created.text);
  assert.equal(created.body.data.englishName, "Birzeit");
  const villagePath = `/api/v1/villages/${created.body.data.id}`;
  assert.equal(created.response.headers.get("location"), villagePath);

  const found = await request("GET", villagePath);
  assert.equal(found.response.status, 200);
  assert.deepEqual(found.body.data, created.body.data);

  const updated = await request("PATCH", villagePath, {
    englishName: "Bir Zeit",
    governorateId: 2,
    nameOrigin: null,
    latitude: null,
  });
  assert.equal(updated.response.status, 200, updated.text);
  assert.equal(updated.body.data.englishName, "Bir Zeit");
  assert.equal(updated.body.data.governorateId, 2);
  assert.equal(updated.body.data.nameOrigin, null);
  assert.equal(updated.body.data.latitude, null);
  assert.equal(updated.body.data.arabicName, validVillage.arabicName);
  assert.equal(updated.body.data.longitude, 35.19);
  assert.equal(updated.body.data.locationDescription, "North of Ramallah");
  assert.equal(updated.body.data.historicalOverview, "Village history");
  assert.equal(updated.body.data.elevation, -10);
  assert.equal(updated.body.data.landArea, 0);

  const deleted = await request("DELETE", villagePath);
  assert.equal(deleted.response.status, 200, deleted.text);
  assert.deepEqual(deleted.body, {
    message: "Village deleted successfully",
    data: { id: created.body.data.id },
  });
  assertError(await request("GET", villagePath), 404);
});

test("all optional fields accept null and coordinate boundaries are valid", async (t) => {
  mockDatabase(t);
  const optionalFields = {
    nameOrigin: null,
    locationDescription: null,
    historicalOverview: null,
    latitude: null,
    longitude: null,
    elevation: null,
    landArea: null,
  };
  const created = await request("POST", "/api/v1/villages", { ...validVillage, ...optionalFields });
  assert.equal(created.response.status, 201, created.text);
  for (const key of Object.keys(optionalFields)) assert.equal(created.body.data[key], null);
  for (const [latitude, longitude] of [[-90, -180], [90, 180]]) {
    const updated = await request("PATCH", `/api/v1/villages/${created.body.data.id}`, { latitude, longitude });
    assert.equal(updated.response.status, 200, updated.text);
  }
});

test("POST validates required names, field types, unknown fields, and numeric ranges", async (t) => {
  const database = mockDatabase(t);
  const invalidBodies = [
    {},
    { arabicName: "بيرزيت", governorateId: 1 },
    { englishName: "Birzeit", governorateId: 1 },
    { ...validVillage, arabicName: "  " },
    { ...validVillage, englishName: "  " },
    { ...validVillage, englishName: null },
    { ...validVillage, governorateId: "1" },
    { ...validVillage, governorateId: null },
    { ...validVillage, governorateId: 0 },
    { ...validVillage, governorateId: 1.5 },
    { ...validVillage, governorateId: 2147483648 },
    { ...validVillage, nameAr: "بيرزيت" },
    { ...validVillage, id: 123 },
    { ...validVillage, latitude: 90.01 },
    { ...validVillage, latitude: -90.01 },
    { ...validVillage, longitude: 180.01 },
    { ...validVillage, longitude: -180.01 },
    { ...validVillage, landArea: -1 },
    { ...validVillage, elevation: "100" },
    { ...validVillage, historicalOverview: [] },
  ];
  for (const body of invalidBodies) {
    const result = await request("POST", "/api/v1/villages", body);
    assertError(result, 400);
    assert.ok(Array.isArray(result.body.error.details));
  }
  assert.equal(database.create.mock.callCount(), 0);
});

test("PATCH rejects empty, unknown, null required, and invalid optional fields", async (t) => {
  const database = mockDatabase(t, [{ id: 1, ...validVillage }]);
  for (const body of [
    {},
    { nameAr: "اسم" },
    { arabicName: null },
    { englishName: " " },
    { governorateId: null },
    { governorateId: 2147483648 },
    { latitude: "31.97" },
    { longitude: -181 },
    { landArea: -1 },
    { locationDescription: false },
  ]) {
    const result = await request("PATCH", "/api/v1/villages/1", body);
    assertError(result, 400);
    assert.ok(Array.isArray(result.body.error.details));
  }
  assert.equal(database.update.mock.callCount(), 0);
  assert.deepEqual(database.villages.get(1), { id: 1, ...validVillage });
});

test("IDs must be positive decimal PostgreSQL integers on all individual routes", async (t) => {
  const database = mockDatabase(t);
  for (const id of ["0", "-1", "1.5", "1e2", "0x10", "2147483648", "abc", "%20"]) {
    for (const method of ["GET", "PATCH", "DELETE"]) {
      assertError(await request(method, `/api/v1/villages/${id}`, method === "PATCH" ? { englishName: "Name" } : undefined), 400);
    }
  }
  assert.equal(database.findUnique.mock.callCount(), 0);
  assert.equal(database.update.mock.callCount(), 0);
  assert.equal(database.delete.mock.callCount(), 0);
});

test("missing villages and governorates return 404 without writes", async (t) => {
  const database = mockDatabase(t, [{ id: 1, ...validVillage }]);
  assertError(await request("GET", "/api/v1/villages/999"), 404);
  assertError(await request("PATCH", "/api/v1/villages/999", { englishName: "Missing" }), 404);
  assertError(await request("DELETE", "/api/v1/villages/999"), 404);
  assertError(await request("POST", "/api/v1/villages", { ...validVillage, governorateId: 999 }), 404);
  assertError(await request("PATCH", "/api/v1/villages/1", { governorateId: 999 }), 404);
  assert.equal(database.create.mock.callCount(), 0);
  assert.ok(database.update.mock.calls.every(({ arguments: [query] }) => query.data.governorateId !== 999));
  assert.deepEqual(database.villages.get(1), { id: 1, ...validVillage });
});

for (const [method, delegate] of [["PATCH", "update"], ["DELETE", "delete"]]) {
  test(`${method} returns 404 when a village disappears during a write`, async (t) => {
    const database = mockDatabase(t, [{ id: 1, ...validVillage }]);
    database[delegate].mock.mockImplementation(async () => { throw prismaError("P2025"); });
    assertError(await request(method, "/api/v1/villages/1", method === "PATCH" ? { englishName: "Changed" } : undefined), 404);
  });
}

for (const [method, delegate] of [["POST", "create"], ["PATCH", "update"], ["DELETE", "delete"]]) {
  test(`${method} returns 409 for a database foreign-key conflict`, async (t) => {
    const database = mockDatabase(t, [{ id: 1, ...validVillage }]);
    database[delegate].mock.mockImplementation(async () => { throw prismaError("P2003"); });
    const path = method === "POST" ? "/api/v1/villages" : "/api/v1/villages/1";
    const body = method === "DELETE" ? undefined : validVillage;
    const result = await request(method, path, body);
    assertError(result, 409);
    assert.doesNotMatch(result.text, /Private database details/);
  });
}

test("unexpected database failures return a sanitized JSON error", async (t) => {
  const database = mockDatabase(t);
  database.create.mock.mockImplementation(async () => {
    throw new Error("password=secret; internal host=db.example; SELECT * FROM Village");
  });
  t.mock.method(console, "error", () => {});
  const result = await request("POST", "/api/v1/villages", validVillage);
  assertError(result, 500);
  assert.doesNotMatch(result.text, /secret|db\.example|SELECT|stack/i);
});

test("malformed JSON and non-finite numbers are rejected before persistence", async (t) => {
  const database = mockDatabase(t);
  for (const body of ['{"arabicName":', '{"arabicName":"اسم","englishName":"Name","governorateId":1,"elevation":1e999}']) {
    const response = await fetch(`${baseUrl}/api/v1/villages`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${writeToken}` },
      body,
    });
    const text = await response.text();
    assertError({ response, text, body: JSON.parse(text) }, 400);
  }
  assert.equal(database.create.mock.callCount(), 0);
});

test("existing root and GET routes work with both village route prefixes", async (t) => {
  mockDatabase(t, [{ id: 1, ...validVillage }]);
  const root = await request("GET", "/");
  assert.equal(root.response.status, 200);
  assert.equal(typeof root.body.message, "string");
  for (const prefix of ["/api/v1/villages", "/v1/villages"]) {
    const list = await request("GET", prefix);
    assert.equal(list.response.status, 200);
    assert.deepEqual(list.body.data, [{ id: 1, ...validVillage }]);
    const found = await request("GET", `${prefix}/1`);
    assert.equal(found.response.status, 200);
    assert.deepEqual(found.body.data, { id: 1, ...validVillage });
  }
  const legacyCreated = await request("POST", "/v1/villages", validVillage);
  assert.equal(legacyCreated.response.status, 201, legacyCreated.text);
  assert.equal(legacyCreated.response.headers.get("location"), `/api/v1/villages/${legacyCreated.body.data.id}`);
});
