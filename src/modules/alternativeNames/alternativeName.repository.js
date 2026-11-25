import { prisma } from "../../config/db.js";
import { toPrismaPage } from "../../utils/pagination.js";

const findApprovedVillage = (villageId, db = prisma) =>
  db.village.findUnique({
    where: { id: villageId, status: "APPROVED" },
    select: { id: true },
  });

const findPage = async (
  villageId,
  { search, language, nameType, sortBy, sortOrder, page, limit },
) => {
  const where = {
    villageId,
    ...(search && { name: { contains: search, mode: "insensitive" } }),
    ...(language && { language: { equals: language, mode: "insensitive" } }),
    ...(nameType && { nameType: { equals: nameType, mode: "insensitive" } }),
  };

  const orderBy = sortBy === "id"
    ? [{ id: sortOrder }]
    : [{ [sortBy]: sortOrder }, { id: "asc" }];

  const [names, total] = await prisma.$transaction(
    [
      prisma.alternativeVillageName.findMany({
        where,
        orderBy,
        ...toPrismaPage({ page, limit }),
      }),
      prisma.alternativeVillageName.count({ where }),
    ],
    { isolationLevel: "RepeatableRead" },
  );

  return { names, total };
};

const findById = (villageId, nameId, db = prisma) =>
  db.alternativeVillageName.findUnique({
    where: { id: nameId, villageId },
  });

const create = (villageId, data, db) =>
  db.alternativeVillageName.create({
    data: { ...data, villageId },
  });

const update = (villageId, nameId, data, db) =>
  db.alternativeVillageName.update({
    where: { id: nameId, villageId },
    data,
  });

const remove = (villageId, nameId, db) =>
  db.alternativeVillageName.delete({
    where: { id: nameId, villageId },
  });

export { findApprovedVillage, findPage, findById, create, update, remove };