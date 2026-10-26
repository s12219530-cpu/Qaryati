import * as agricultureRepository from "./agriculture.repository.js";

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
      "Agricultural product not found"
    );
  }

  if (error.code === "P2003") {
    throw createError(
      409,
      "FOREIGN_KEY_CONFLICT",
      "Related village changed or no longer exists"
    );
  }

  throw error;
};

const requireVillage = async (villageId) => {
  const village = await agricultureRepository.findVillageById(
    villageId
  );

  if (!village) {
    throw createError(404, "NOT_FOUND", "Village not found");
  }
};

const getAgriculturalProducts = async (villageId) => {
  await requireVillage(villageId);

  return agricultureRepository.findAllByVillage(villageId);
};

const getAgriculturalProduct = async (villageId, productId) => {
  await requireVillage(villageId);

  const product = await agricultureRepository.findById(
    villageId,
    productId
  );

  if (!product) {
    throw createError(
      404,
      "NOT_FOUND",
      "Agricultural product not found"
    );
  }

  return product;
};

const createAgriculturalProduct = async (villageId, data) => {
  await requireVillage(villageId);

  try {
    return await agricultureRepository.create(villageId, data);
  } catch (error) {
    handleWriteError(error);
  }
};

const updateAgriculturalProduct = async (
  villageId,
  productId,
  data
) => {
  await getAgriculturalProduct(villageId, productId);

  try {
    return await agricultureRepository.update(
      villageId,
      productId,
      data
    );
  } catch (error) {
    handleWriteError(error);
  }
};

const deleteAgriculturalProduct = async (villageId, productId) => {
  await getAgriculturalProduct(villageId, productId);

  try {
    return await agricultureRepository.remove(
      villageId,
      productId
    );
  } catch (error) {
    handleWriteError(error);
  }
};

export {
  getAgriculturalProducts,
  getAgriculturalProduct,
  createAgriculturalProduct,
  updateAgriculturalProduct,
  deleteAgriculturalProduct,
};