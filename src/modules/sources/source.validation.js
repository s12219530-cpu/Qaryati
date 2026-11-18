import { z } from "zod";
import {
  positiveIntegerString,
  paginationQueryFields,
} from "../../utils/pagination.js";

const optionalText = (max) => z.string().trim().min(1).max(max).nullable().optional();

const sourceIdParamsSchema = z.object({
  id: positiveIntegerString(),
});

const createSourceSchema = z.object({
  title: z.string().trim().min(1).max(300),
  author: optionalText(200),
  publisher: optionalText(200),
  url: z.url({ protocol: /^https?$/ }).max(2000).nullable().optional(),
  publicationYear: z.number()
    .int()
    .min(1)
    .refine((year) => year <= new Date().getFullYear(), {
      message: "Publication year cannot be in the future",
    })
    .nullable()
    .optional(),
  notes: optionalText(2000),
}).strict();

const updateSourceSchema = createSourceSchema.partial().refine(
  (data) => Object.values(data).some((value) => value !== undefined),
  { message: "At least one field is required" },
);

const sourceListQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  sortBy: z.enum(["id", "title", "publicationYear", "createdAt"]).default("id"),
  sortOrder: z.enum(["asc", "desc"]).default("asc"),
  ...paginationQueryFields,
}).strict();

export {
  sourceIdParamsSchema,
  createSourceSchema,
  updateSourceSchema,
  sourceListQuerySchema,
};
