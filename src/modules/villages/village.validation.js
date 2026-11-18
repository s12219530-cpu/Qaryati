import { z } from "zod";

const MAX_DATABASE_ID = 2147483647;
const VILLAGE_STATUSES = ["PENDING", "APPROVED", "REJECTED"];

const databaseId = z.number().int().positive().max(MAX_DATABASE_ID);
const optionalText = z.string().trim().nullable().optional();

const positiveIntegerString = (max) =>
  z.string()
    .regex(/^[1-9]\d*$/, "Must be a positive integer")
    .transform(Number)
    .pipe(z.number().int().positive().max(max));

// ---------- Params ----------

const villageIdParamsSchema = z.object({
  id: positiveIntegerString(MAX_DATABASE_ID),
});

// ---------- Bodies ----------

const createVillageSchema = z.object({
  arabicName: z.string().trim().min(1),
  englishName: z.string().trim().min(1),
  governorateId: databaseId,
  nameOrigin: optionalText,
  locationDescription: optionalText,
  historicalOverview: optionalText,
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
  elevation: z.number().finite().nullable().optional(),
  landArea: z.number().finite().nonnegative().nullable().optional(),
}).strict();

const updateVillageSchema = createVillageSchema.partial().refine(
  (data) => Object.values(data).some((value) => value !== undefined),
  { message: "At least one field is required" },
);

const rejectVillageSchema = z.object({
  reason: z.string().trim().min(1).max(1000),
}).strict();

// ---------- Queries ----------

const villageListQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  governorateId: positiveIntegerString(MAX_DATABASE_ID).optional(),
  page: positiveIntegerString(100000).default(1),
  limit: positiveIntegerString(100).default(10),
  sortBy: z.enum(["id", "arabicName", "englishName", "createdAt"]).default("id"),
  sortOrder: z.enum(["asc", "desc"]).default("asc"),
}).strict();

const mySubmissionsQuerySchema = villageListQuerySchema.extend({
  status: z.enum(VILLAGE_STATUSES).optional(),
});

const reviewQueueQuerySchema = villageListQuerySchema.extend({
  status: z.enum(VILLAGE_STATUSES).default("PENDING"),
});

export {
  villageIdParamsSchema,
  createVillageSchema,
  updateVillageSchema,
  rejectVillageSchema,
  villageListQuerySchema,
  mySubmissionsQuerySchema,
  reviewQueueQuerySchema,
};
