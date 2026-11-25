import { prisma } from "../../config/db.js";
import { toPrismaPage } from "../../utils/pagination.js";

const findPage = async ({ search, sortBy, sortOrder, page, limit }) => {
  const where = search
    ? {
        OR: [
          { arabicName: { contains: search, mode: "insensitive" } },
          { englishName: { contains: search, mode: "insensitive" } },
        ],
      }
    : {};

  const orderBy = sortBy === "id"
    ? [{ id: sortOrder }]
    : [{ [sortBy]: sortOrder }, { id: "asc" }];

  const [governorates, total] = await prisma.$transaction(
    [
      prisma.governorate.findMany({
        where,
        orderBy,
        ...toPrismaPage({ page, limit }),
      }),
      prisma.governorate.count({ where }),
    ],
    { isolationLevel: "RepeatableRead" },
  );

  return { governorates, total };
};

const findById = (governorateId) =>
  prisma.governorate.findUnique({
    where: { id: governorateId },
  });

export { findPage, findById };