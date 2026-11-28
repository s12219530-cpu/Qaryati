import { z } from "zod";
import {
  positiveIntegerString,
  paginationQueryFields,
} from "../../utils/pagination.js";

const AUDIT_ACTIONS = ["CREATE", "UPDATE", "DELETE", "APPROVE", "REJECT"];

const AUDITED_ENTITIES = [
  "Village",
  "Source",
  "PopulationRecord",
  "AgriculturalProduct",
  "EconomicActivity",
  "AlternativeVillageName",
  "HistoricalEvent",
  "HeritageItem",
  "Landmark",
  "PublicFacility",
  "Municipality",
  "City",
  "VillageNearbyCity",
];

const auditLogQuerySchema = z.object({
  entityType: z.enum(AUDITED_ENTITIES).optional(),
  entityId: positiveIntegerString().optional(),
  userId: positiveIntegerString().optional(),
  action: z.enum(AUDIT_ACTIONS).optional(),
  from: z.iso.datetime({ offset: true }).transform((v) => new Date(v)).optional(),
  to: z.iso.datetime({ offset: true }).transform((v) => new Date(v)).optional(),
  sortOrder: z.enum(["asc", "desc"]).default("desc"),
  ...paginationQueryFields,
}).strict();

export { AUDIT_ACTIONS, AUDITED_ENTITIES, auditLogQuerySchema };
