import * as repository from "./alternativeName.repository.js";
import { withTransaction } from "../../config/db.js";
import { AuditAction, record } from "../audit/audit.service.js";
import { AppError } from "../../utils/AppError.js";
import { buildPaginationMeta } from "../../utils/pagination.js";

const ENTITY_TYPE = "AlternativeVillageName";

const requireVillage = async (villageId, db) => {
  const village = await repository.findApprovedVillage(villageId, db);

  if (!village) {
    throw AppError.notFound("Village not found");
  }
};

const requireName = async (villageId, nameId, db) => {
  const name = await repository.findById(villageId, nameId, db);

  if (!name) {
    throw AppError.notFound("Alternative name not found");
  }

  return name;
};

const writeName = async (villageId, work) => {
  try {
    return await withTransaction(async (db) => {
      await requireVillage(villageId, db);
      return work(db);
    });
  } catch (error) {
    if (error.code === "P2025") {
      throw AppError.notFound("Alternative name not found");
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

const listNames = async (villageId, query) => {
  await requireVillage(villageId);
  const { names, total } = await repository.findPage(villageId, query);

  return { names, pagination: buildPaginationMeta(total, query) };
};

const getName = async (villageId, nameId) => {
  await requireVillage(villageId);
  return requireName(villageId, nameId);
};

const createName = (villageId, data, actorId) =>
  writeName(villageId, async (db) => {
    const after = await repository.create(villageId, data, db);

    await record(db, {
      actorId,
      action: AuditAction.CREATE,
      entityType: ENTITY_TYPE,
      after,
    });

    return after;
  });

const updateName = (villageId, nameId, data, actorId) =>
  writeName(villageId, async (db) => {
    const before = await requireName(villageId, nameId, db);
    const after = await repository.update(villageId, nameId, data, db);

    await record(db, {
      actorId,
      action: AuditAction.UPDATE,
      entityType: ENTITY_TYPE,
      before,
      after,
    });

    return after;
  });

const deleteName = (villageId, nameId, actorId) =>
  writeName(villageId, async (db) => {
    const before = await repository.remove(villageId, nameId, db);

    await record(db, {
      actorId,
      action: AuditAction.DELETE,
      entityType: ENTITY_TYPE,
      before,
    });
  });

export { listNames, getName, createName, updateName, deleteName };