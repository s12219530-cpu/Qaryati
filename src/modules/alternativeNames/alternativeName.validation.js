import { z } from "zod";
import {
  paginationQueryFields,
  positiveIntegerString,
} from "../../utils/pagination.js";

const villageParams = z.object({
  villageId: positiveIntegerString(),
});

const nameParams = villageParams.extend({
  nameId: positiveIntegerString(),
});

const createNameBody = z.object({
  name: z.string().trim().min(1).max(200),
  language: z.string().trim().min(1).max(50).nullable().optional(),
  nameType: z.string().trim().min(1).max(50).nullable().optional(),
}).strict();

const updateNameBody = createNameBody.partial().refine(
  (data) => Object.values(data).some((value) => value !== undefined),
  { message: "At least one field is required" },
);

const listNamesQuery = z.object({
  search: z.string().trim().min(1).max(200).optional(),
  language: z.string().trim().min(1).max(50).optional(),
  nameType: z.string().trim().min(1).max(50).optional(),
  sortBy: z.enum(["id", "name", "createdAt"]).default("name"),
  sortOrder: z.enum(["asc", "desc"]).default("asc"),
  ...paginationQueryFields,
}).strict();

export {
  villageParams,
  nameParams,
  createNameBody,
  updateNameBody,
  listNamesQuery,
};