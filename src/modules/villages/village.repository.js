import { prisma } from "../../config/db.js";

const findAll = async ({
  search,
  governorateId,
  page = 1,
  limit = 10,
  sortBy = "id",
  sortOrder = "asc",
} = {}) => {
  const where = {};

  if (search) {
    where.OR = [
      {
        arabicName: {
          contains: search,
          mode: "insensitive",
        },
      },
      {
        englishName: {
          contains: search,
          mode: "insensitive",
        },
      },
    ];
  }

  if (governorateId !== undefined) {
    where.governorateId = governorateId;
  }

  const orderBy = [{ [sortBy]: sortOrder }];

  if (sortBy !== "id") {
    orderBy.push({ id: "asc" });
  }

  const [villages, total] = await prisma.$transaction(
    [
      prisma.village.findMany({
        where,
        orderBy,
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.village.count({ where }),
    ],
        {
      isolationLevel: "RepeatableRead",
      maxWait: 15000,
      timeout: 20000,
    }
  );

  return {
    villages,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  };
};

const findById = async (id) => {
  return prisma.village.findUnique({
    where: { id },
  });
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
  return prisma.village.update({
    where: { id },
    data,
  });
};

const remove = async (id) => {
  return prisma.village.delete({
    where: { id },
  });
};

export {
  findAll,
  findById,
  findGovernorateById,
  create,
  update,
  remove,
};