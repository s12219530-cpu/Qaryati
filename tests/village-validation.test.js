import test from "node:test";
import assert from "node:assert/strict";
import {
  createVillageSchema,
  updateVillageSchema,
} from "../src/modules/villages/village.validation.js";

const requiredFields = { arabicName: "بيتا", governorateId: 1 };

test("village submissions accept omitted and explicitly unknown English names", () => {
  assert.deepEqual(createVillageSchema.parse(requiredFields), requiredFields);
  assert.equal(createVillageSchema.parse({ ...requiredFields, englishName: null }).englishName, null);
  assert.equal(createVillageSchema.parse({ ...requiredFields, englishName: "  Beita  " }).englishName, "Beita");
  assert.equal(createVillageSchema.safeParse({ ...requiredFields, englishName: "  " }).success, false);
  assert.equal(createVillageSchema.safeParse({ governorateId: 1 }).success, false);
});

test("village patches distinguish leaving the English name unchanged from clearing it", () => {
  assert.deepEqual(updateVillageSchema.parse({ arabicName: "بيتا" }), { arabicName: "بيتا" });
  assert.deepEqual(updateVillageSchema.parse({ englishName: null }), { englishName: null });
  assert.equal(updateVillageSchema.safeParse({ englishName: "  " }).success, false);
  assert.equal(updateVillageSchema.safeParse({}).success, false);
});
