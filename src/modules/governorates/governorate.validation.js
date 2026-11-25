import { z } from "zod";
import {
  paginationQueryFields,
  positiveIntegerString,
} from "../../utils/pagination.js";

const governorateParams = z.object({
  governorateId: positiveIntegerString(),
});

const listGovernoratesQuery = z.object({
  search: z.string().trim().min(1).max(200).optional(),
  sortBy: z.enum(["id", "arabicName", "englishName"]).default("arabicName"),
  sortOrder: z.enum(["asc", "desc"]).default("asc"),
  ...paginationQueryFields,
}).strict();

export { governorateParams, listGovernoratesQuery };