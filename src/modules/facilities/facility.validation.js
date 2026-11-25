import { z } from "zod";
import {
  paginationQueryFields,
  positiveIntegerString,
} from "../../utils/pagination.js";

const villageParams = z.object({
  villageId: positiveIntegerString(),
});

const facilityParams = villageParams.extend({
  facilityId: positiveIntegerString(),
});

const createFacilityBody = z.object({
  name: z.string().trim().min(1).max(200),
  type: z.string().trim().min(1).max(100),
  description: z.string().trim().min(1).max(5000).nullable().optional(),
}).strict();

const updateFacilityBody = createFacilityBody.partial().refine(
  (data) => Object.values(data).some((value) => value !== undefined),
  { message: "At least one field is required" },
);

const listFacilitiesQuery = z.object({
  search: z.string().trim().min(1).max(200).optional(),
  type: z.string().trim().min(1).max(100).optional(),
  sortBy: z.enum(["id", "name", "type", "createdAt"]).default("name"),
  sortOrder: z.enum(["asc", "desc"]).default("asc"),
  ...paginationQueryFields,
}).strict();

export {
  villageParams,
  facilityParams,
  createFacilityBody,
  updateFacilityBody,
  listFacilitiesQuery,
};