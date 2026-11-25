import { z } from "zod";
import {
  MAX_DATABASE_ID,
  paginationQueryFields,
  positiveIntegerString,
} from "../../utils/pagination.js";

const villageParams = z.object({
  villageId: positiveIntegerString(),
});

const landmarkParams = villageParams.extend({
  landmarkId: positiveIntegerString(),
});

const createLandmarkBody = z.object({
  name: z.string().trim().min(1).max(200),
  type: z.string().trim().min(1).max(100).nullable().optional(),
  description: z.string().trim().min(1).max(5000).nullable().optional(),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
  sourceId: z.number().int().positive().max(MAX_DATABASE_ID).nullable().optional(),
}).strict();

const updateLandmarkBody = createLandmarkBody.partial().refine(
  (data) => Object.values(data).some((value) => value !== undefined),
  { message: "At least one field is required" },
);

const listLandmarksQuery = z.object({
  search: z.string().trim().min(1).max(200).optional(),
  type: z.string().trim().min(1).max(100).optional(),
  sortBy: z.enum(["id", "name", "createdAt"]).default("name"),
  sortOrder: z.enum(["asc", "desc"]).default("asc"),
  ...paginationQueryFields,
}).strict();

export {
  villageParams,
  landmarkParams,
  createLandmarkBody,
  updateLandmarkBody,
  listLandmarksQuery,
};