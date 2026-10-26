import * as villageRepository from "./village.repository.js";

const createError = (status, code, message) => {
  const error = new Error(message);
  error.status = status;
  error.code = code;
  return error;
};

const handleWriteError = (error) => {
  if (error.code === "P2025") {
    throw createError(404, "NOT_FOUND", "Village not found");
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

const requireGovernorate = async (id) => {
  const governorate = await villageRepository.findGovernorateById(id);

  if (!governorate) {
    throw createError(404, "NOT_FOUND", "Governorate not found");
  }
};

const getAllVillages = async (query = {}) => {
  return villageRepository.findAll(query);
};

const getVillageById = async (id) => {
  const village = await villageRepository.findById(id);

  if (!village) {
    throw createError(404, "NOT_FOUND", "Village not found");
  }

  return village;
};

const createVillage = async (data) => {
  await requireGovernorate(data.governorateId);

  try {
    return await villageRepository.create(data);
  } catch (error) {
    handleWriteError(error);
  }
};

const updateVillage = async (id, data) => {
  await getVillageById(id);

  if (data.governorateId !== undefined) {
    await requireGovernorate(data.governorateId);
  }

  try {
    return await villageRepository.update(id, data);
  } catch (error) {
    handleWriteError(error);
  }
};

const deleteVillage = async (id) => {
  try {
    await villageRepository.remove(id);
  } catch (error) {
    handleWriteError(error);
  }
};

export {
  getAllVillages,
  getVillageById,
  createVillage,
  updateVillage,
  deleteVillage,
};