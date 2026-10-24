import { prisma } from "../../config/db.js";

const findAll = async () => {
  return prisma.village.findMany();
};

const findById = async (id) => {
  return prisma.village.findUnique({ where: { id } });
};

const findGovernorateById = async (id) => {
  return prisma.governorate.findUnique({
    where: { id },
    select: { id: true },
  });
};

const create = async (data) => {
  return prisma.village.create({ data });
};

const update = async (id, data) => {
  return prisma.village.update({ where: { id }, data });
};

const remove = async (id) => {
  return prisma.village.delete({ where: { id } });
};

export { findAll, findById, findGovernorateById, create, update, remove };
