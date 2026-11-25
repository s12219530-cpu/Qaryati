import { z } from "zod";
import {
  MAX_DATABASE_ID,
  paginationQueryFields,
  positiveIntegerString,
} from "../../utils/pagination.js";

const villageParams = z.object({
  villageId: positiveIntegerString(),
});

const eventParams = villageParams.extend({
  eventId: positiveIntegerString(),
});

const createEventBody = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().min(1).max(5000),
  eventDate: z.iso.date().nullable().optional(),
  eventYear: z.number().int().min(1).max(9999).nullable().optional(),
  sourceId: z.number().int().positive().max(MAX_DATABASE_ID).nullable().optional(),
}).strict();

const updateEventBody = createEventBody.partial().refine(
  (data) => Object.keys(data).length > 0,
  { message: "At least one field is required" },
);

const listEventsQuery = z.object({
  search: z.string().trim().min(1).max(200).optional(),
  eventYear: positiveIntegerString(9999).optional(),
  sortBy: z.enum(["id", "title", "eventYear", "eventDate"]).default("eventYear"),
  sortOrder: z.enum(["asc", "desc"]).default("asc"),
  ...paginationQueryFields,
}).strict();

export {
  villageParams,
  eventParams,
  createEventBody,
  updateEventBody,
  listEventsQuery,
};