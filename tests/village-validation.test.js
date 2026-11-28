import test from "node:test";
import assert from "node:assert/strict";
import {
  createVillageSchema,
  updateVillageSchema,
  villageListQuerySchema,
} from "../src/modules/villages/village.validation.js";

const requiredFields = { arabicName: "بيتا", governorateId: 1 };

test("village submissions accept omitted and explicitly unknown English names", () => {
  assert.deepEqual(createVillageSchema.parse(requiredFields), requiredFields);
  assert.equal(createVillageSchema.parse({ ...requiredFields, englishName: null }).englishName, null);
  assert.equal(createVillageSchema.parse({ ...requiredFields, englishName: "  Beita  " }).englishName, "Beita");
  assert.equal(createVillageSchema.safeParse({ ...requiredFields, englishName: "  " }).success, false);
  assert.equal(createVillageSchema.safeParse({ governorateId: 1 }).success, false);
});

test("municipality IDs are validated and null clears an existing affiliation", () => {
  assert.equal(createVillageSchema.parse({ ...requiredFields, municipalityId: 2 }).municipalityId, 2);
  assert.deepEqual(updateVillageSchema.parse({ municipalityId: null }), { municipalityId: null });
  for (const municipalityId of [-1, 1.5, "1", 2147483648]) {
    assert.equal(updateVillageSchema.safeParse({ municipalityId }).success, false);
  }
  assert.equal(villageListQuerySchema.parse({ municipalityId: "2" }).municipalityId, 2);
  assert.equal(villageListQuerySchema.safeParse({ municipalityId: "0" }).success, false);
});

test("village patches distinguish leaving the English name unchanged from clearing it", () => {
  assert.deepEqual(updateVillageSchema.parse({ arabicName: "بيتا" }), { arabicName: "بيتا" });
  assert.deepEqual(updateVillageSchema.parse({ englishName: null }), { englishName: null });
  assert.equal(updateVillageSchema.safeParse({ englishName: "  " }).success, false);
  assert.equal(updateVillageSchema.safeParse({}).success, false);
});
