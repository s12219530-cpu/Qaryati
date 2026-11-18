import { prisma } from "../../config/db.js";

// Sub-resources can only be attached to publicly visible villages.
const findVillageById = async (villageId) => {
  return prisma.village.findUnique({
    where: { id: villageId, status: "APPROVED" },
    select: { id: true },
  });
};

const findSourceById = async (sourceId) => {
  return prisma.source.findUnique({
    where: { id: sourceId },
    select: { id: true },
  });
};

const findAllByVillage = async (villageId) => {
  return prisma.populationRecord.findMany({
    where: { villageId },
    orderBy: { year: "asc" },
    include: { source: true },
  });
};

const findById = async (villageId, recordId) => {
  return prisma.populationRecord.findFirst({
    where: {
      id: recordId,
      villageId,
    },
    include: { source: true },
  });
};

const findByVillageAndYear = async (villageId, year) => {
  return prisma.populationRecord.findUnique({
    where: {
      villageId_year: {
        villageId,
        year,
      },
    },
  });
};

const create = async (villageId, data, db = prisma) => {
  return db.populationRecord.create({
    data: {
      ...data,
      villageId,
    },
    include: { source: true },
  });
};

const update = async (villageId, recordId, data, db = prisma) => {
  return db.populationRecord.update({
    where: {
      id: recordId,
      villageId,
    },
    data,
    include: { source: true },
  });
};

const remove = async (villageId, recordId, db = prisma) => {
  return db.populationRecord.delete({
    where: {
      id: recordId,
      villageId,
    },
  });
};

export {
  findVillageById,
  findSourceById,
  findAllByVillage,
  findById,
  findByVillageAndYear,
  create,
  update,
  remove,
};