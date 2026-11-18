import * as populationRepository from "./population.repository.js";
import * as auditService from "../audit/audit.service.js";
import { withTransaction } from "../../config/db.js";

const createError = (status, code, message) => {
  const error = new Error(message);
  error.status = status;
  error.code = code;
  return error;
};

const handleWriteError = (error) => {
  if (error.code === "P2002") {
    throw createError(
      409,
      "DUPLICATE_RECORD",
      "A population record already exists for this village and year"
    );
  }

  if (error.code === "P2025") {
    throw createError(
      404,
      "NOT_FOUND",
      "Population record not found"
    );
  }

  if (error.code === "P2003") {
    throw createError(
      409,
      "FOREIGN_KEY_CONFLICT",
      "Related village or source changed or no longer exists"
    );
  }

  throw error;
};

const requireVillage = async (villageId) => {
  const village = await populationRepository.findVillageById(villageId);

  if (!village) {
    throw createError(404, "NOT_FOUND", "Village not found");
  }
};

const requireSource = async (sourceId) => {
  const source = await populationRepository.findSourceById(sourceId);

  if (!source) {
    throw createError(404, "NOT_FOUND", "Source not found");
  }
};

const getPopulationHistory = async (villageId) => {
  await requireVillage(villageId);

  return populationRepository.findAllByVillage(villageId);
};

const getPopulationRecord = async (villageId, recordId) => {
  await requireVillage(villageId);

  const record = await populationRepository.findById(
    villageId,
    recordId
  );

  if (!record) {
    throw createError(
      404,
      "NOT_FOUND",
      "Population record not found"
    );
  }

  return record;
};

const createPopulationRecord = async (villageId, data, actorId) => {
  await requireVillage(villageId);
  await requireSource(data.sourceId);

  const existing = await populationRepository.findByVillageAndYear(
    villageId,
    data.year
  );

  if (existing) {
    throw createError(
      409,
      "DUPLICATE_RECORD",
      "A population record already exists for this village and year"
    );
  }

  try {
    return await withTransaction(async (tx) => {
      const result = await populationRepository.create(villageId, data, tx);

      await auditService.record(tx, {
        actorId,
        action: auditService.AuditAction.CREATE,
        entityType: "PopulationRecord",
        after: result,
      });

      return result;
    });
  } catch (error) {
    handleWriteError(error);
  }
};

const updatePopulationRecord = async (villageId, recordId, data, actorId) => {
  const before = await getPopulationRecord(villageId, recordId);

  if (data.sourceId !== undefined) {
    await requireSource(data.sourceId);
  }

  if (data.year !== undefined) {
    const existing = await populationRepository.findByVillageAndYear(
      villageId,
      data.year
    );

    if (existing && existing.id !== recordId) {
      throw createError(
        409,
        "DUPLICATE_RECORD",
        "A population record already exists for this village and year"
      );
    }
  }

  try {
    return await withTransaction(async (tx) => {
      const result = await populationRepository.update(villageId, recordId, data, tx);

      await auditService.record(tx, {
        actorId,
        action: auditService.AuditAction.UPDATE,
        entityType: "PopulationRecord",
        before,
        after: result,
      });

      return result;
    });
  } catch (error) {
    handleWriteError(error);
  }
};

const deletePopulationRecord = async (villageId, recordId, actorId) => {
  await getPopulationRecord(villageId, recordId);

  try {
    return await withTransaction(async (tx) => {
      const result = await populationRepository.remove(villageId, recordId, tx);

      await auditService.record(tx, {
        actorId,
        action: auditService.AuditAction.DELETE,
        entityType: "PopulationRecord",
        before: result,
      });

      return result;
    });
  } catch (error) {
    handleWriteError(error);
  }
};

export {
  getPopulationHistory,
  getPopulationRecord,
  createPopulationRecord,
  updatePopulationRecord,
  deletePopulationRecord,
};