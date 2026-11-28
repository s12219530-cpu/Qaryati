import * as sourceRepository from "./source.repository.js";
import * as auditService from "../audit/audit.service.js";
import { withTransaction } from "../../config/db.js";
import { AppError } from "../../utils/AppError.js";
import { translateDbError } from "../../utils/dbErrors.js";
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

const deleteSource = async (id, actorId) => {
  try {
    await withTransaction(async (tx) => {
      const before = await sourceRepository.remove(id, tx);
      await auditService.record(tx, {
        actorId,
        action: AuditAction.DELETE,
        entityType: ENTITY,
        before,
      });
    });
  } catch (error) {
    // The database enforces retention even when a citation is created concurrently.
    throw translateDbError(error, {
      foreignKey: () =>
        AppError.conflict("SOURCE_IN_USE", "Source has citations; update those records first"),
      notFound: sourceNotFound,
    });
  }
};

export { listSources, getSource, createSource, updateSource, deleteSource };