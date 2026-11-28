import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import test from "node:test";
import jwt from "jsonwebtoken";

const integrationUrl = process.env.QARYATI_INTEGRATION_URL;

test("database integration", { skip: !integrationUrl }, async (t) => {
  const url = new URL(integrationUrl);
  assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(url.hostname), "use a loopback test database");
  assert.equal(url.pathname, "/qaryati_integration", "use the dedicated integration database");
  process.env.DATABASE_URL = integrationUrl;
  process.env.JWT_SECRET = randomUUID() + randomUUID();

  const { default: app } = await import("../src/app.js");
  const { prisma } = await import("../src/config/db.js");
  const { updateVillage } = await import("../src/modules/villages/village.service.js");
  t.after(() => prisma.$disconnect());

  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  }));

  const baseUrl = "http://127.0.0.1:" + server.address().port + "/api/v1";
  const runId = randomUUID();
  const governorate = await prisma.governorate.create({
    data: { arabicName: runId, englishName: runId },
  });
  async function createToken(role) {
    const account = await prisma.user.create({
      data: {
        name: role, email: role.toLowerCase() + "-" + runId + "@example.test",
        passwordHash: "unused-test-fixture", role,
      },
    });
    return jwt.sign({}, process.env.JWT_SECRET, {
      issuer: "qaryati-api", subject: String(account.id), expiresIn: "5m",
    });
  }

  const [viewer, editor, admin] = await Promise.all(["VIEWER", "EDITOR", "ADMIN"].map(createToken));

  async function request(method, path, { token, body } = {}) {
    const headers = {};
    if (token) headers.Authorization = "Bearer " + token;
    if (body !== undefined) headers["Content-Type"] = "application/json";
    const response = await fetch(baseUrl + path, {
      method, headers, body: body === undefined ? undefined : JSON.stringify(body),
    });
    assert.match(response.headers.get("x-request-id") ?? "", /^[0-9a-f-]{36}$/);
    return { status: response.status, json: await response.json() };
  }

  async function expect(status, method, path, options) {
    const result = await request(method, path, options);
    assert.equal(result.status, status, JSON.stringify(result.json));
    return result.json;
  }

  async function createSource(title) {
    const result = await expect(201, "POST", "/sources", { token: editor, body: { title } });
    return result.data.id;
  }

  const villageBody = { arabicName: "قرية اختبار", governorateId: governorate.id };
  async function submit(fields = {}) {
    const result = await expect(201, "POST", "/villages", {
      token: viewer, body: { ...villageBody, ...fields },
    });
    return result.data.id;
  }
  const approve = id => expect(200, "PATCH", "/villages/" + id + "/approve", { token: admin });

  await t.test("village citations need claim text and are visible after approval", async () => {
    const sourceId = await createSource("Test village history");
    const absent = await prisma.source.create({ data: { title: "Removed source fixture" } });
    await prisma.source.delete({ where: { id: absent.id } });
    await expect(404, "POST", "/villages", {
      token: viewer, body: { ...villageBody, nameOrigin: "Recorded origin", nameOriginSourceId: absent.id },
    });
    await expect(400, "POST", "/villages", {
      token: viewer, body: { ...villageBody, nameOrigin: "  ", nameOriginSourceId: sourceId },
    });
    const id = await submit({
      nameOrigin: "Recorded origin", nameOriginSourceId: sourceId,
      historicalOverview: "Recorded history", historicalOverviewSourceId: sourceId,
    });
    const path = "/villages/" + id;
    await expect(404, "GET", path);
    await approve(id);
    const { data } = await expect(200, "GET", path);
    assert.equal(data.nameOriginSourceId, sourceId);
    assert.equal(data.historicalOverviewSourceId, sourceId);
    const sourcePath = "/sources/" + sourceId;
    const { data: source } = await expect(200, "GET", sourcePath);
    assert.equal(source.usage.villageNameOrigins, 1);
    assert.equal(source.usage.villageHistoricalOverviews, 1);
    assert.equal(source.usage.total, 2);
    const failed = await expect(409, "DELETE", sourcePath, { token: admin });
    assert.equal(failed.error.code, "SOURCE_IN_USE");
    await expect(400, "PATCH", path, { token: editor, body: { nameOrigin: null } });
    await expect(200, "PATCH", path, {
      token: editor, body: { nameOrigin: null, nameOriginSourceId: null, historicalOverviewSourceId: null },
    });
    const audit = await prisma.auditLog.findFirstOrThrow({
      where: { entityType: "Village", entityId: id, action: "UPDATE" },
    });
    assert.deepEqual(audit.changes.nameOriginSourceId, { from: sourceId, to: null });
    await expect(200, "DELETE", sourcePath, { token: admin });
  });

  await t.test("concurrent source deletion and citation creation preserve references", async () => {
    const sourceId = await createSource("Concurrent citation fixture");
    const id = await submit({ historicalOverview: "History awaiting a citation" });
    const [patch, removal] = await Promise.all([
      request("PATCH", "/villages/" + id, { token: editor, body: { historicalOverviewSourceId: sourceId } }),
      request("DELETE", "/sources/" + sourceId, { token: admin }),
    ]);
    const village = await prisma.village.findUniqueOrThrow({ where: { id } });
    if (patch.status === 200) {
      assert.equal(removal.status, 409);
      assert.equal(removal.json.error.code, "SOURCE_IN_USE");
      assert.equal(village.historicalOverviewSourceId, sourceId);
    } else {
      assert.ok([404, 409].includes(patch.status), JSON.stringify(patch.json));
      assert.equal(removal.status, 200);
      assert.equal(village.historicalOverviewSourceId, null);
    }
  });

  await t.test("population references are protected and record IDs are scoped to their village", async () => {
    const [first, second] = await Promise.all([submit(), submit()]);
    await Promise.all([approve(first), approve(second)]);
    const sourceId = await createSource("Test population report");
    const { data: record } = await expect(201, "POST", "/villages/" + first + "/population", {
      token: editor, body: { population: 100, year: 2020, sourceId },
    });
    await expect(404, "GET", "/villages/" + second + "/population/" + record.id);
    const failure = await expect(409, "DELETE", "/sources/" + sourceId, { token: admin });
    assert.equal(failure.error.code, "SOURCE_IN_USE");
    assert.equal((await prisma.populationRecord.findUniqueOrThrow({ where: { id: record.id } })).sourceId, sourceId);
  });

  await t.test("concurrent reviews record one decision and audit failures roll back village writes", async () => {
    const id = await submit({ historicalOverview: "Original text" });
    const path = "/villages/" + id + "/approve";
    const reviews = await Promise.all([
      request("PATCH", path, { token: admin }),
      request("PATCH", path, { token: admin }),
    ]);
    assert.deepEqual(reviews.map(result => result.status).sort(), [200, 409]);
    assert.equal(await prisma.auditLog.count({
      where: { entityType: "Village", entityId: id, action: "APPROVE" },
    }), 1);

    const removedActor = await prisma.user.create({
      data: { email: "removed-" + runId + "@example.test", name: "Removed actor", passwordHash: "unused" },
    });
    await prisma.user.delete({ where: { id: removedActor.id } });
    await assert.rejects(
      updateVillage(id, { historicalOverview: "Must roll back" }, removedActor.id),
      { code: "FOREIGN_KEY_CONFLICT" },
    );
    assert.equal((await prisma.village.findUniqueOrThrow({ where: { id } })).historicalOverview, "Original text");
    assert.equal(await prisma.auditLog.count({
      where: { entityType: "Village", entityId: id, action: "UPDATE" },
    }), 0);
  });
});
