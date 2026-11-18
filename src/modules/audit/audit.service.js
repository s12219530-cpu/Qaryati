import * as auditRepository from "./audit.repository.js";
import { buildPaginationMeta } from "../../utils/pagination.js";

const AuditAction = Object.freeze({
  CREATE: "CREATE",
  UPDATE: "UPDATE",
  DELETE: "DELETE",
  APPROVE: "APPROVE",
  REJECT: "REJECT",
});

// Bookkeeping columns that change on every write and carry no meaning.
const IGNORED_FIELDS = new Set(["createdAt", "updatedAt"]);

// Decimal and Date values become plain JSON (strings) for the JSONB column.
const toJson = (value) => JSON.parse(JSON.stringify(value));

// Nested objects are included relations (e.g. a population record's source);
// they are audited as their own entities, so only the record's columns stay.
const isColumnValue = (value) => value === null || typeof value !== "object";

const withoutIgnoredFields = (record) =>
  Object.fromEntries(
    Object.entries(toJson(record)).filter(
      ([field, value]) => !IGNORED_FIELDS.has(field) && isColumnValue(value)
    )
  );

/** `{ field: { from, to } }` for every field whose value changed. */
const diff = (before, after) => {
  const old = withoutIgnoredFields(before);
  const next = withoutIgnoredFields(after);

  return Object.fromEntries(
    Object.keys(next)
      .filter((field) => JSON.stringify(old[field]) !== JSON.stringify(next[field]))
      .map((field) => [field, { from: old[field] ?? null, to: next[field] }])
  );
};

const describeChanges = (action, before, after) => {
  if (action === AuditAction.CREATE) return { after: withoutIgnoredFields(after) };
  if (action === AuditAction.DELETE) return { before: withoutIgnoredFields(before) };
  return diff(before, after);
};

/**
 * Records who changed what and when. Pass the transaction client `db` so the
 * entry is written atomically with the change it describes.
 *
 * @param db         Prisma transaction client
 * @param actorId    id of the authenticated user
 * @param action     one of AuditAction
 * @param entityType Prisma model name, e.g. "Village"
 * @param before     record before the change (omit on CREATE)
 * @param after      record after the change (omit on DELETE)
 */
const record = (db, { actorId, action, entityType, before, after, description }) =>
  auditRepository.create(
    {
      userId: actorId,
      action,
      entityType,
      entityId: (after ?? before).id,
      description,
      changes: describeChanges(action, before, after),
    },
    db
  );

const listAuditLogs = async (query) => {
  const { logs, total } = await auditRepository.findPage(query);

  return { logs, pagination: buildPaginationMeta(total, query) };
};

export { AuditAction, describeChanges, record, listAuditLogs };
