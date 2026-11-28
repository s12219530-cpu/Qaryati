import { z } from "zod";
import {
  MAX_DATABASE_ID,
  positiveIntegerString,
  paginationQueryFields,
} from "../../utils/pagination.js";

const VILLAGE_STATUSES = ["PENDING", "APPROVED", "REJECTED"];

const databaseId = z.number().int().positive().max(MAX_DATABASE_ID);
const optionalText = z.string().trim().nullable().optional();

// ---------- Params ----------

const villageIdParamsSchema = z.object({
  id: positiveIntegerString(),
});

// ---------- Bodies ----------

const createVillageSchema = z.object({
  arabicName: z.string().trim().min(1),
  englishName: z.string().trim().min(1).nullable().optional(),
  governorateId: databaseId,
  municipalityId: databaseId.nullable().optional(),
  nameOrigin: optionalText,
  nameOriginSourceId: databaseId.nullable().optional(),
  locationDescription: optionalText,
  historicalOverview: optionalText,
  historicalOverviewSourceId: databaseId.nullable().optional(),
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
  governorateId: positiveIntegerString().optional(),
  municipalityId: positiveIntegerString().optional(),
  sortBy: z.enum(["id", "arabicName", "englishName", "createdAt"]).default("id"),
  sortOrder: z.enum(["asc", "desc"]).default("asc"),
  ...paginationQueryFields,
}).strict();

const mySubmissionsQuerySchema = villageListQuerySchema.extend({
  status: z.enum(VILLAGE_STATUSES).optional(),
});

const nearbyQuerySchema = z.object({
  radiusKm: z.string()
    .regex(/^\d+(\.\d+)?$/, "Must be a positive number")
    .transform(Number)
    .pipe(z.number().min(0.1).max(100))
    .default(10),
  limit: positiveIntegerString(50).default(10),
}).strict();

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
  nearbyQuerySchema,
};
