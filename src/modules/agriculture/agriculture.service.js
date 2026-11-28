import * as agricultureRepository from "./agriculture.repository.js";
import * as auditService from "../audit/audit.service.js";
import { withTransaction } from "../../config/db.js";
import { AppError } from "../../utils/AppError.js";

const handleWriteError = (error) => {
  if (error.code === "P2025") {
    throw AppError.notFound("Agricultural product not found");
  }

  if (error.code === "P2003") {
    throw AppError.conflict(
      "FOREIGN_KEY_CONFLICT",
      "Related village changed or no longer exists",
    );
  }

  throw error;
};

const requireVillage = async (villageId) => {
  const village = await agricultureRepository.findVillageById(
    villageId
  );

  if (!village) {
    throw AppError.notFound("Village not found");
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
    throw AppError.notFound("Agricultural product not found");
  }

  return product;
};

const createAgriculturalProduct = async (villageId, data, actorId) => {
  await requireVillage(villageId);

  try {
    return await withTransaction(async (tx) => {
      const result = await agricultureRepository.create(villageId, data, tx);

      await auditService.record(tx, {
        actorId,
        action: auditService.AuditAction.CREATE,
        entityType: "AgriculturalProduct",
        after: result,
      });

      return result;
    });
  } catch (error) {
    handleWriteError(error);
  }
};

const updateAgriculturalProduct = async (
  villageId,
  productId,
  data,
  actorId
) => {
  const before = await getAgriculturalProduct(villageId, productId);

  try {
    return await withTransaction(async (tx) => {
      const result = await agricultureRepository.update(villageId, productId, data, tx);

      await auditService.record(tx, {
        actorId,
        action: auditService.AuditAction.UPDATE,
        entityType: "AgriculturalProduct",
        before,
        after: result,
      });

      return result;
    });
  } catch (error) {
    handleWriteError(error);
  }
};

const deleteAgriculturalProduct = async (villageId, productId, actorId) => {
  await getAgriculturalProduct(villageId, productId);

  try {
    return await withTransaction(async (tx) => {
      const result = await agricultureRepository.remove(villageId, productId, tx);

      await auditService.record(tx, {
        actorId,
        action: auditService.AuditAction.DELETE,
        entityType: "AgriculturalProduct",
        before: result,
      });

      return result;
    });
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