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
  { search, eventYear, sortBy, sortOrder, page, limit },
) => {
  const where = {
    villageId,
    ...(eventYear !== undefined && { eventYear }),
    ...(search && {
      OR: [
        { title: { contains: search, mode: "insensitive" } },
        { description: { contains: search, mode: "insensitive" } },
      ],
    }),
  };

  const orderBy = sortBy === "id"
    ? [{ id: sortOrder }]
    : [{ [sortBy]: sortOrder }, { id: "asc" }];

  const [events, total] = await prisma.$transaction(
    [
      prisma.historicalEvent.findMany({
        where,
        orderBy,
        ...toPrismaPage({ page, limit }),
        include: { source: true },
      }),
      prisma.historicalEvent.count({ where }),
    ],
    { isolationLevel: "RepeatableRead" },
  );

  return { events, total };
};

const findById = (villageId, eventId, db = prisma) =>
  db.historicalEvent.findUnique({
    where: { id: eventId, villageId },
    include: { source: true },
  });

const create = (villageId, data, db) =>
  db.historicalEvent.create({
    data: { ...data, villageId },
    include: { source: true },
  });

const update = (villageId, eventId, data, db) =>
  db.historicalEvent.update({
    where: { id: eventId, villageId },
    data,
    include: { source: true },
  });

const remove = (villageId, eventId, db) =>
  db.historicalEvent.delete({
    where: { id: eventId, villageId },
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