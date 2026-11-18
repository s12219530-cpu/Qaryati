import { prisma } from "../../config/db.js";

// Moderation details are internal; public endpoints never expose them.
const PUBLIC_OMIT = {
  status: true,
  submittedById: true,
  reviewedById: true,
  reviewedAt: true,
  rejectionReason: true,
};

const buildWhere = ({ search, governorateId, status, submittedById }) => ({
  ...(status && { status }),
  ...(submittedById !== undefined && { submittedById }),
  ...(governorateId !== undefined && { governorateId }),
  ...(search && {
    OR: [
      { arabicName: { contains: search, mode: "insensitive" } },
      { englishName: { contains: search, mode: "insensitive" } },
    ],
  }),
});

const buildOrderBy = (sortBy, sortOrder) =>
  sortBy === "id"
    ? [{ id: sortOrder }]
    : [{ [sortBy]: sortOrder }, { id: "asc" }];

const findPage = async (
  { page, limit, sortBy, sortOrder, ...filters },
  { publicView = false } = {}
) => {
  const where = buildWhere(filters);

  const [villages, total] = await prisma.$transaction(
    [
      prisma.village.findMany({
        where,
        orderBy: buildOrderBy(sortBy, sortOrder),
        skip: (page - 1) * limit,
        take: limit,
        ...(publicView && { omit: PUBLIC_OMIT }),
      }),
      prisma.village.count({ where }),
    ],
    { isolationLevel: "RepeatableRead" }
  );

  return { villages, total };
};

const findById = (id) =>
  prisma.village.findUnique({ where: { id } });

const findApprovedById = (id) =>
  prisma.village.findUnique({
    where: { id, status: "APPROVED" },
    omit: PUBLIC_OMIT,
  });

const governorateExists = async (id) =>
  (await prisma.governorate.count({ where: { id } })) > 0;

const create = (data) =>
  prisma.village.create({ data });

const update = (id, data) =>
  prisma.village.update({ where: { id }, data });

const remove = (id) =>
  prisma.village.delete({ where: { id } });

/**
 * Atomically moves a PENDING village to a reviewed state. The status
 * condition in the WHERE clause prevents two admins reviewing it twice.
 * Returns the updated village, or null when nothing was PENDING.
 */
const reviewPending = async (id, reviewData) => {
  const { count } = await prisma.village.updateMany({
    where: { id, status: "PENDING" },
    data: { ...reviewData, reviewedAt: new Date() },
  });

  return count === 1 ? findById(id) : null;
};

export {
  findPage,
  findById,
  findApprovedById,
  governorateExists,
  create,
  update,
  remove,
  reviewPending,
};
