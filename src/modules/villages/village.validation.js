import { z } from "zod";

const databaseId = z.number().int().positive().max(2147483647);
const optionalText = z.string().trim().nullable().optional();

const createVillageSchema = z.object({
  arabicName: z.string().trim().min(1),
  englishName: z.string().trim().min(1),
  governorateId: databaseId,
  nameOrigin: optionalText,
  locationDescription: optionalText,
  historicalOverview: optionalText,
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
  elevation: z.number().finite().nullable().optional(),
  landArea: z.number().finite().nonnegative().nullable().optional(),
}).strict();

const updateVillageSchema = createVillageSchema.partial().refine(
  (data) => Object.values(data).some((value) => value !== undefined),
  { message: "At least one field is required" },
);

const validateBody = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body);

  if (!result.success) {
    return res.status(400).json({
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid request data",
        details: result.error.issues,
      },
    });
  }

  req.body = result.data;
  next();
};

const validateId = (req, res, next) => {
  const id = req.params.id;

  if (!/^[1-9]\d*$/.test(id) || !databaseId.safeParse(Number(id)).success) {
    return res.status(400).json({
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid village ID",
      },
    });
  }

  next();
};

export { createVillageSchema, updateVillageSchema, validateBody, validateId };
