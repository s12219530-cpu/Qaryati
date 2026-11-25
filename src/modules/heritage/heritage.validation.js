import { z } from "zod";
import {
  MAX_DATABASE_ID,
  paginationQueryFields,
  positiveIntegerString,
} from "../../utils/pagination.js";

const villageParams = z.object({
  villageId: positiveIntegerString(),
});

const heritageItemParams = villageParams.extend({
  itemId: positiveIntegerString(),
});

const createHeritageItemBody = z.object({
  name: z.string().trim().min(1).max(200),
  category: z.string().trim().min(1).max(100).nullable().optional(),
  description: z.string().trim().min(1).max(5000).nullable().optional(),
  sourceId: z.number().int().positive().max(MAX_DATABASE_ID).nullable().optional(),
}).strict();

const updateHeritageItemBody = createHeritageItemBody.partial().refine(
  (data) => Object.keys(data).length > 0,
  { message: "At least one field is required" },
);

const listHeritageItemsQuery = z.object({
  search: z.string().trim().min(1).max(200).optional(),
  category: z.string().trim().min(1).max(100).optional(),
  sortBy: z.enum(["id", "name", "createdAt"]).default("name"),
  sortOrder: z.enum(["asc", "desc"]).default("asc"),
  ...paginationQueryFields,
}).strict();

export {
  villageParams,
  heritageItemParams,
  createHeritageItemBody,
  updateHeritageItemBody,
  listHeritageItemsQuery,
};