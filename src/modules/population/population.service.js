import * as populationRepository from "./population.repository.js";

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

const createPopulationRecord = async (villageId, data) => {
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
    return await populationRepository.create(villageId, data);
  } catch (error) {
    handleWriteError(error);
  }
};

const updatePopulationRecord = async (villageId, recordId, data) => {
  await getPopulationRecord(villageId, recordId);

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
    return await populationRepository.update(
      villageId,
      recordId,
      data
    );
  } catch (error) {
    handleWriteError(error);
  }
};

const deletePopulationRecord = async (villageId, recordId) => {
  await getPopulationRecord(villageId, recordId);

  try {
    return await populationRepository.remove(villageId, recordId);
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