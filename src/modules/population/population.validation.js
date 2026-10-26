import { z } from "zod";

const databaseId = z.number().int().positive().max(2147483647);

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

const validateBody = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body);

  if (!result.success) {
    return res.status(400).json({
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid population data",
        details: result.error.issues,
      },
    });
  }

  req.body = result.data;
  next();
};

const validateIds = (req, res, next) => {
  for (const field of ["villageId", "recordId"]) {
    const value = req.params[field];

    if (value === undefined) continue;

    if (
      !/^[1-9]\d*$/.test(value) ||
      !databaseId.safeParse(Number(value)).success
    ) {
      return res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: `Invalid ${field}`,
        },
      });
    }
  }

  next();
};

export {
  createPopulationSchema,
  updatePopulationSchema,
  validateBody,
  validateIds,
};