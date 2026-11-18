import { prisma } from "../../config/db.js";

// Sub-resources can only be attached to publicly visible villages.
const findVillageById = async (villageId) => {
  return prisma.village.findUnique({
    where: { id: villageId, status: "APPROVED" },
    select: { id: true },
  });
};

const findAllByVillage = async (villageId) => {
  return prisma.agriculturalProduct.findMany({
    where: { villageId },
    orderBy: [
      { name: "asc" },
      { id: "asc" },
    ],
  });
};

const findById = async (villageId, productId) => {
  return prisma.agriculturalProduct.findFirst({
    where: {
      id: productId,
      villageId,
    },
  });
};

const create = async (villageId, data) => {
  return prisma.agriculturalProduct.create({
    data: {
      name: data.name,
      description: data.description,
      villageId,
    },
  });
};

const update = async (villageId, productId, data) => {
  return prisma.agriculturalProduct.update({
    where: {
      id: productId,
      villageId,
    },
    data,
  });
};

const remove = async (villageId, productId) => {
  return prisma.agriculturalProduct.delete({
    where: {
      id: productId,
      villageId,
    },
  });
};

export {
  findVillageById,
  findAllByVillage,
  findById,
  create,
  update,
  remove,
};