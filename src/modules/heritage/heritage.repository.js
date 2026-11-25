import { prisma } from "../../config/db.js";
import { toPrismaPage } from "../../utils/pagination.js";

const findApprovedVillage = (villageId, db = prisma) =>
  db.village.findUnique({
    where: { id: villageId, status: "APPROVED" },
    select: { id: true },
  });

const findSource = (sourceId, db) =>
  db.source.findUnique({
    where: { id: sourceId },
    select: { id: true },
  });

const findPage = async (
  villageId,
  { search, category, sortBy, sortOrder, page, limit },
) => {
  const where = {
    villageId,
    ...(category && {
      category: { equals: category, mode: "insensitive" },
    }),
    ...(search && {
      OR: [
        { name: { contains: search, mode: "insensitive" } },
        { description: { contains: search, mode: "insensitive" } },
      ],
    }),
  };

  const orderBy = sortBy === "id"
    ? [{ id: sortOrder }]
    : [{ [sortBy]: sortOrder }, { id: "asc" }];

  const [items, total] = await prisma.$transaction(
    [
      prisma.heritageItem.findMany({
        where,
        orderBy,
        ...toPrismaPage({ page, limit }),
        include: { source: true },
      }),
      prisma.heritageItem.count({ where }),
    ],
    { isolationLevel: "RepeatableRead" },
  );

  return { items, total };
};

const findById = (villageId, itemId, db = prisma) =>
  db.heritageItem.findUnique({
    where: { id: itemId, villageId },
    include: { source: true },
  });

const create = (villageId, data, db) =>
  db.heritageItem.create({
    data: { ...data, villageId },
    include: { source: true },
  });

const update = (villageId, itemId, data, db) =>
  db.heritageItem.update({
    where: { id: itemId, villageId },
    data,
    include: { source: true },
  });

const remove = (villageId, itemId, db) =>
  db.heritageItem.delete({
    where: { id: itemId, villageId },
  });

export {
  findApprovedVillage,
  findSource,
  findPage,
  findById,
  create,
  update,
  remove,
};