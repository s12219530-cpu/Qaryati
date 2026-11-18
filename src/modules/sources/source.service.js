import * as sourceRepository from "./source.repository.js";
import * as auditService from "../audit/audit.service.js";
import { withTransaction } from "../../config/db.js";
import { AppError } from "../../utils/AppError.js";
import { buildPaginationMeta } from "../../utils/pagination.js";

const ENTITY = "Source";
const { AuditAction } = auditService;

const sourceNotFound = () => AppError.notFound("Source not found");

/** `_count` from Prisma → `{ populationRecords: 2, ..., total: 2 }`. */
const toUsage = (counts) => ({
  ...counts,
  total: Object.values(counts).reduce((sum, count) => sum + count, 0),
});

const listSources = async (query) => {
  const { sources, total } = await sourceRepository.findPage(query);

  return { sources, pagination: buildPaginationMeta(total, query) };
};

const findWithUsage = async (id, db) => {
  const source = await sourceRepository.findByIdWithUsage(id, db);

  if (!source) throw sourceNotFound();

  const { _count, ...fields } = source;
  return { ...fields, usage: toUsage(_count) };
};

const getSource = (id) => findWithUsage(id);

const createSource = (data, actorId) =>
  withTransaction(async (tx) => {
    const source = await sourceRepository.create(data, tx);

    await auditService.record(tx, {
      actorId,
      action: AuditAction.CREATE,
      entityType: ENTITY,
      after: source,
    });

    return source;
  });

const updateSource = (id, data, actorId) =>
  withTransaction(async (tx) => {
    const before = await sourceRepository.findById(id, tx);
    if (!before) throw sourceNotFound();

    const source = await sourceRepository.update(id, data, tx);

    await auditService.record(tx, {
      actorId,
      action: AuditAction.UPDATE,
      entityType: ENTITY,
      before,
      after: source,
    });

    return source;
  });

/**
 * A cited source is not deleted: removing it would silently strip the
 * provenance from population records, events, landmarks, and heritage items.
 * The usage check runs in the same transaction as the delete.
 */
const deleteSource = (id, actorId) =>
  withTransaction(async (tx) => {
    const { usage } = await findWithUsage(id, tx);

    if (usage.total > 0) {
      throw AppError.conflict(
        "SOURCE_IN_USE",
        `Source is cited by ${usage.total} record(s); update those records first`
      );
    }

    const before = await sourceRepository.remove(id, tx);

    await auditService.record(tx, {
      actorId,
      action: AuditAction.DELETE,
      entityType: ENTITY,
      before,
    });
  });

export { listSources, getSource, createSource, updateSource, deleteSource };
