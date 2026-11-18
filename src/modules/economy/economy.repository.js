import { prisma } from "../../config/db.js";

// Sub-resources can only be attached to publicly visible villages.
const findVillageById = async (id) => {
  return prisma.village.findUnique({
    where: { id, status: "APPROVED" },
    select: { id: true },
  });
};

const findAllByVillage = async (villageId) => {
  return prisma.economicActivity.findMany({
    where: { villageId },
    orderBy: [{ name: "asc" }, { id: "asc" }],
  });
};

const findById = async (villageId, id) => {
  return prisma.economicActivity.findFirst({
    where: { id, villageId },
  });
};

const create = async (villageId, data, db = prisma) => {
  return db.economicActivity.create({
    data: {
      villageId,
      name: data.name,
      category: data.category,
      description: data.description,
    },
  });
};

const update = async (villageId, id, data, db = prisma) => {
  return db.economicActivity.update({
    where: { id, villageId },
    data,
  });
};

const remove = async (villageId, id, db = prisma) => {
  return db.economicActivity.delete({
    where: { id, villageId },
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