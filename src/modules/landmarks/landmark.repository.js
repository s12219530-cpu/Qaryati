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
  { search, type, sortBy, sortOrder, page, limit },
) => {
  const where = {
    villageId,
    ...(type && { type: { equals: type, mode: "insensitive" } }),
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

  const [landmarks, total] = await prisma.$transaction(
    [
      prisma.landmark.findMany({
        where,
        orderBy,
        ...toPrismaPage({ page, limit }),
        include: { source: true },
      }),
      prisma.landmark.count({ where }),
    ],
    { isolationLevel: "RepeatableRead" },
  );

  return { landmarks, total };
};

const findById = (villageId, landmarkId, db = prisma) =>
  db.landmark.findUnique({
    where: { id: landmarkId, villageId },
    include: { source: true },
  });

const create = (villageId, data, db) =>
  db.landmark.create({
    data: { ...data, villageId },
    include: { source: true },
  });

const update = (villageId, landmarkId, data, db) =>
  db.landmark.update({
    where: { id: landmarkId, villageId },
    data,
    include: { source: true },
  });

const remove = (villageId, landmarkId, db) =>
  db.landmark.delete({
    where: { id: landmarkId, villageId },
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