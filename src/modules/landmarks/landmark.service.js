import * as repository from "./landmark.repository.js";
import { withTransaction } from "../../config/db.js";
import { AuditAction, record } from "../audit/audit.service.js";
import { AppError } from "../../utils/AppError.js";
import { buildPaginationMeta } from "../../utils/pagination.js";

const ENTITY_TYPE = "Landmark";

const requireVillage = async (villageId, db) => {
  const village = await repository.findApprovedVillage(villageId, db);

  if (!village) {
    throw AppError.notFound("Village not found");
  }
};

const requireLandmark = async (villageId, landmarkId, db) => {
  const landmark = await repository.findById(villageId, landmarkId, db);

  if (!landmark) {
    throw AppError.notFound("Landmark not found");
  }

  return landmark;
};

const validateSource = async (sourceId, db) => {
  if (sourceId == null) return;

  const source = await repository.findSource(sourceId, db);

  if (!source) {
    throw AppError.notFound("Source not found");
  }
};

const writeLandmark = async (villageId, work) => {
  try {
    return await withTransaction(async (db) => {
      await requireVillage(villageId, db);
      return work(db);
    });
  } catch (error) {
    if (error.code === "P2025") {
      throw AppError.notFound("Landmark not found");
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

const listLandmarks = async (villageId, query) => {
  await requireVillage(villageId);
  const { landmarks, total } = await repository.findPage(villageId, query);

  return { landmarks, pagination: buildPaginationMeta(total, query) };
};

const getLandmark = async (villageId, landmarkId) => {
  await requireVillage(villageId);
  return requireLandmark(villageId, landmarkId);
};

const createLandmark = (villageId, data, actorId) =>
  writeLandmark(villageId, async (db) => {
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

const updateLandmark = (villageId, landmarkId, data, actorId) =>
  writeLandmark(villageId, async (db) => {
    const before = await requireLandmark(villageId, landmarkId, db);
    await validateSource(data.sourceId, db);
    const after = await repository.update(villageId, landmarkId, data, db);

    await record(db, {
      actorId,
      action: AuditAction.UPDATE,
      entityType: ENTITY_TYPE,
      before,
      after,
    });

    return after;
  });

const deleteLandmark = (villageId, landmarkId, actorId) =>
  writeLandmark(villageId, async (db) => {
    const before = await repository.remove(villageId, landmarkId, db);

    await record(db, {
      actorId,
      action: AuditAction.DELETE,
      entityType: ENTITY_TYPE,
      before,
    });
  });

export {
  listLandmarks,
  getLandmark,
  createLandmark,
  updateLandmark,
  deleteLandmark,
};