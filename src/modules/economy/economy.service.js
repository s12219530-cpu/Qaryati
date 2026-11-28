import * as economyRepository from "./economy.repository.js";
import * as auditService from "../audit/audit.service.js";
import { withTransaction } from "../../config/db.js";
import { AppError } from "../../utils/AppError.js";

const handleWriteError = (error) => {
  if (error.code === "P2025") {
    throw AppError.notFound("Economic activity not found");
  }

  if (error.code === "P2003") {
    throw AppError.conflict(
      "FOREIGN_KEY_CONFLICT",
      "Related data changed or prevents this operation",
    );
  }

  throw error;
};

const requireVillage = async (villageId) => {
  const village = await economyRepository.findVillageById(villageId);

  if (!village) {
    throw AppError.notFound("Village not found");
  }
};

const getEconomicActivities = async (villageId) => {
  await requireVillage(villageId);

  return economyRepository.findAllByVillage(villageId);
};

const getEconomicActivity = async (villageId, activityId) => {
  await requireVillage(villageId);

  const activity = await economyRepository.findById(
    villageId,
    activityId
  );

  if (!activity) {
    throw AppError.notFound("Economic activity not found");
  }

  return activity;
};

const createEconomicActivity = async (villageId, data, actorId) => {
  await requireVillage(villageId);

  try {
    return await withTransaction(async (tx) => {
      const result = await economyRepository.create(villageId, data, tx);

      await auditService.record(tx, {
        actorId,
        action: auditService.AuditAction.CREATE,
        entityType: "EconomicActivity",
        after: result,
      });

      return result;
    });
  } catch (error) {
    handleWriteError(error);
  }
};

const updateEconomicActivity = async (
  villageId,
  activityId,
  data,
  actorId
) => {
  const before = await getEconomicActivity(villageId, activityId);

  try {
    return await withTransaction(async (tx) => {
      const result = await economyRepository.update(villageId, activityId, data, tx);

      await auditService.record(tx, {
        actorId,
        action: auditService.AuditAction.UPDATE,
        entityType: "EconomicActivity",
        before,
        after: result,
      });

      return result;
    });
  } catch (error) {
    handleWriteError(error);
  }
};

const deleteEconomicActivity = async (villageId, activityId, actorId) => {
  await getEconomicActivity(villageId, activityId);

  try {
    return await withTransaction(async (tx) => {
      const result = await economyRepository.remove(villageId, activityId, tx);

      await auditService.record(tx, {
        actorId,
        action: auditService.AuditAction.DELETE,
        entityType: "EconomicActivity",
        before: result,
      });

      return result;
    });
  } catch (error) {
    handleWriteError(error);
  }
};

export {
  getEconomicActivities,
  getEconomicActivity,
  createEconomicActivity,
  updateEconomicActivity,
  deleteEconomicActivity,
};