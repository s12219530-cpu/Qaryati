import { z } from "zod";
import { positiveIntegerString } from "../../utils/pagination.js";

const villageParams = z.object({
  villageId: positiveIntegerString(),
});

const productParams = villageParams.extend({
  productId: positiveIntegerString(),
});

const createAgricultureSchema = z.object({
  name: z.string().trim().min(1).max(200),
  description: z.string().trim().max(5000).nullable().optional(),
}).strict();

const updateAgricultureSchema = createAgricultureSchema
  .partial()
  .refine(
    (data) => Object.values(data).some((value) => value !== undefined),
    { message: "At least one field is required" }
  );

export {
  villageParams,
  productParams,
  createAgricultureSchema,
  updateAgricultureSchema,
};