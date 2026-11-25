

import { prisma } from "../../config/db.js";
import { toPrismaPage } from "../../utils/pagination.js";

const findApprovedVillage = (villageId, db = prisma) =>
  db.village.findUnique({
    where: { id: villageId, status: "APPROVED" },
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

  const [facilities, total] = await prisma.$transaction(
    [
      prisma.publicFacility.findMany({
        where,
        orderBy,
        ...toPrismaPage({ page, limit }),
      }),
      prisma.publicFacility.count({ where }),
    ],
    { isolationLevel: "RepeatableRead" },
  );

  return { facilities, total };
};

const findById = (villageId, facilityId, db = prisma) =>
  db.publicFacility.findUnique({
    where: { id: facilityId, villageId },
  });

const create = (villageId, data, db) =>
  db.publicFacility.create({
    data: { ...data, villageId },
  });

const update = (villageId, facilityId, data, db) =>
  db.publicFacility.update({
    where: { id: facilityId, villageId },
    data,
  });

const remove = (villageId, facilityId, db) =>
  db.publicFacility.delete({
    where: { id: facilityId, villageId },
  });

export { findApprovedVillage, findPage, findById, create, update, remove };