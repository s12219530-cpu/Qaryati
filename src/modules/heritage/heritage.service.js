import * as repository from "./heritage.repository.js";
import { withTransaction } from "../../config/db.js";
import { AuditAction, record } from "../audit/audit.service.js";
import { AppError } from "../../utils/AppError.js";
import { buildPaginationMeta } from "../../utils/pagination.js";

const ENTITY_TYPE = "HeritageItem";

const requireVillage = async (villageId, db) => {
  const village = await repository.findApprovedVillage(villageId, db);

  if (!village) {
    throw AppError.notFound("Village not found");
  }
};

const requireItem = async (villageId, itemId, db) => {
  const item = await repository.findById(villageId, itemId, db);

  if (!item) {
    throw AppError.notFound("Heritage item not found");
  }

  return item;
};

const validateSource = async (sourceId, db) => {
  if (sourceId == null) return;

  const source = await repository.findSource(sourceId, db);

  if (!source) {
    throw AppError.notFound("Source not found");
  }
};

const writeItem = async (villageId, work) => {
  try {
    return await withTransaction(async (db) => {
      await requireVillage(villageId, db);
      return work(db);
    });
  } catch (error) {
    if (error.code === "P2025") {
      throw AppError.notFound("Heritage item not found");
    }

    if (error.code === "P2003") {
      throw AppError.conflict(
        "FOREIGN_KEY_CONFLICT",
        "A related record changed or no longer exists",
      );
    }

    throw error;
  }
};

const listItems = async (villageId, query) => {
  await requireVillage(villageId);
  const { items, total } = await repository.findPage(villageId, query);

  return { items, pagination: buildPaginationMeta(total, query) };
};

const getItem = async (villageId, itemId) => {
  await requireVillage(villageId);
  return requireItem(villageId, itemId);
};

const createItem = (villageId, data, actorId) =>
  writeItem(villageId, async (db) => {
    await validateSource(data.sourceId, db);
    const after = await repository.create(villageId, data, db);

    await record(db, {
      actorId,
      action: AuditAction.CREATE,
      entityType: ENTITY_TYPE,
      after,
    });

    return after;
  });

const updateItem = (villageId, itemId, data, actorId) =>
  writeItem(villageId, async (db) => {
    const before = await requireItem(villageId, itemId, db);
    await validateSource(data.sourceId, db);
    const after = await repository.update(villageId, itemId, data, db);

    await record(db, {
      actorId,
      action: AuditAction.UPDATE,
      entityType: ENTITY_TYPE,
      before,
      after,
    });

    return after;
  });

const deleteItem = (villageId, itemId, actorId) =>
  writeItem(villageId, async (db) => {
    const before = await repository.remove(villageId, itemId, db);

    await record(db, {
      actorId,
      action: AuditAction.DELETE,
      entityType: ENTITY_TYPE,
      before,
    });
  });

export { listItems, getItem, createItem, updateItem, deleteItem };