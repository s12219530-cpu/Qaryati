import { z } from "zod";
import { positiveIntegerString } from "../../utils/pagination.js";

const villageParams = z.object({
  villageId: positiveIntegerString(),
});

const activityParams = villageParams.extend({
  activityId: positiveIntegerString(),
});

const createEconomySchema = z.object({
  name: z.string().trim().min(1).max(200),
  category: z.string().trim().min(1).max(100).nullable().optional(),
  description: z.string().trim().max(5000).nullable().optional(),
}).strict();

const updateEconomySchema = createEconomySchema.partial().refine(
  (data) => Object.values(data).some((value) => value !== undefined),
  { message: "At least one field is required" }
);

export {
  villageParams,
  activityParams,
  createEconomySchema,
  updateEconomySchema,
};