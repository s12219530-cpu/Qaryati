import { z } from "zod";

const databaseId = z.number().int().positive().max(2147483647);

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

const validateBody = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body);

  if (!result.success) {
    return res.status(400).json({
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid agricultural product data",
        details: result.error.issues,
      },
    });
  }

  req.body = result.data;
  next();
};

const validateIds = (req, res, next) => {
  for (const field of ["villageId", "productId"]) {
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
  createAgricultureSchema,
  updateAgricultureSchema,
  validateBody,
  validateIds,
};