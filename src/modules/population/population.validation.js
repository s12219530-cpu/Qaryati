import { z } from "zod";
import { MAX_DATABASE_ID, positiveIntegerString } from "../../utils/pagination.js";

const databaseId = z.number().int().positive().max(MAX_DATABASE_ID);

const villageParams = z.object({
  villageId: positiveIntegerString(),
});

const recordParams = villageParams.extend({
  recordId: positiveIntegerString(),
});

const createPopulationSchema = z.object({
  population: z.number().int().min(0).max(2147483647),

  year: z.number()
    .int()
    .min(1)
    .refine(
      (year) => year <= new Date().getFullYear(),
      { message: "Year cannot be in the future" }
    ),

  sourceId: databaseId,

  notes: z.string().trim().max(2000).nullable().optional(),
}).strict();

const updatePopulationSchema = createPopulationSchema
  .partial()
  .refine(
    (data) => Object.values(data).some((value) => value !== undefined),
    { message: "At least one field is required" }
  );

export {
  villageParams,
  recordParams,
  createPopulationSchema,
  updatePopulationSchema,
};