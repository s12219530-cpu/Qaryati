import * as economyRepository from "./economy.repository.js";

const createError = (status, code, message) => {
  const error = new Error(message);
  error.status = status;
  error.code = code;
  return error;
};

const handleWriteError = (error) => {
  if (error.code === "P2025") {
    throw createError(
      404,
      "NOT_FOUND",
      "Economic activity not found"
    );
  }

  if (error.code === "P2003") {
    throw createError(
      409,
      "FOREIGN_KEY_CONFLICT",
      "Related data changed or prevents this operation"
    );
  }

  throw error;
};

const requireVillage = async (villageId) => {
  const village = await economyRepository.findVillageById(villageId);

  if (!village) {
    throw createError(404, "NOT_FOUND", "Village not found");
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
    throw createError(
      404,
      "NOT_FOUND",
      "Economic activity not found"
    );
  }

  return activity;
};

const createEconomicActivity = async (villageId, data) => {
  await requireVillage(villageId);

  try {
    return await economyRepository.create(villageId, data);
  } catch (error) {
    handleWriteError(error);
  }
};

const updateEconomicActivity = async (
  villageId,
  activityId,
  data
) => {
  await getEconomicActivity(villageId, activityId);

  try {
    return await economyRepository.update(
      villageId,
      activityId,
      data
    );
  } catch (error) {
    handleWriteError(error);
  }
};

const deleteEconomicActivity = async (villageId, activityId) => {
  await getEconomicActivity(villageId, activityId);

  try {
    return await economyRepository.remove(villageId, activityId);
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