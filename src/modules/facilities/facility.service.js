import * as repository from "./facility.repository.js";
import { withTransaction } from "../../config/db.js";
import { AuditAction, record } from "../audit/audit.service.js";
import { AppError } from "../../utils/AppError.js";
import { buildPaginationMeta } from "../../utils/pagination.js";

const ENTITY_TYPE = "PublicFacility";

const requireVillage = async (villageId, db) => {
  const village = await repository.findApprovedVillage(villageId, db);

  if (!village) {
    throw AppError.notFound("Village not found");
  }
};

const requireFacility = async (villageId, facilityId, db) => {
  const facility = await repository.findById(villageId, facilityId, db);

  if (!facility) {
    throw AppError.notFound("Facility not found");
  }

  return facility;
};

const writeFacility = async (villageId, work) => {
  try {
    return await withTransaction(async (db) => {
      await requireVillage(villageId, db);
      return work(db);
    });
  } catch (error) {
    if (error.code === "P2025") {
      throw AppError.notFound("Facility not found");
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

const listFacilities = async (villageId, query) => {
  await requireVillage(villageId);
  const { facilities, total } = await repository.findPage(villageId, query);

  return { facilities, pagination: buildPaginationMeta(total, query) };
};

const getFacility = async (villageId, facilityId) => {
  await requireVillage(villageId);
  return requireFacility(villageId, facilityId);
};

const createFacility = (villageId, data, actorId) =>
  writeFacility(villageId, async (db) => {
    const after = await repository.create(villageId, data, db);

    await record(db, {
      actorId,
      action: AuditAction.CREATE,
      entityType: ENTITY_TYPE,
      after,
    });

    return after;
  });

const updateFacility = (villageId, facilityId, data, actorId) =>
  writeFacility(villageId, async (db) => {
    const before = await requireFacility(villageId, facilityId, db);
    const after = await repository.update(villageId, facilityId, data, db);

    await record(db, {
      actorId,
      action: AuditAction.UPDATE,
      entityType: ENTITY_TYPE,
      before,
      after,
    });

    return after;
  });

const deleteFacility = (villageId, facilityId, actorId) =>
  writeFacility(villageId, async (db) => {
    const before = await repository.remove(villageId, facilityId, db);

    await record(db, {
      actorId,
      action: AuditAction.DELETE,
      entityType: ENTITY_TYPE,
      before,
    });
  });

export {
  listFacilities,
  getFacility,
  createFacility,
  updateFacility,
  deleteFacility,
};