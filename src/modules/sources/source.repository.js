import { prisma } from "../../config/db.js";
import { toPrismaPage } from "../../utils/pagination.js";

// Every relation that cites a source; used to block deleting cited sources.
const USAGE_COUNT = {
  _count: {
    select: {
      populationRecords: true,
      historicalEvents: true,
      landmarks: true,
      heritageItems: true,
    },
  },
};

const buildWhere = ({ search }) =>
  search
    ? {
        OR: [
          { title: { contains: search, mode: "insensitive" } },
          { author: { contains: search, mode: "insensitive" } },
          { publisher: { contains: search, mode: "insensitive" } },
        ],
      }
    : {};

const buildOrderBy = (sortBy, sortOrder) =>
  sortBy === "id"
    ? [{ id: sortOrder }]
    : [{ [sortBy]: { sort: sortOrder, nulls: "last" } }, { id: "asc" }];

const findPage = async ({ page, limit, sortBy, sortOrder, ...filters }) => {
  const where = buildWhere(filters);

  const [sources, total] = await prisma.$transaction([
    prisma.source.findMany({
      where,
      orderBy: buildOrderBy(sortBy, sortOrder),
      ...toPrismaPage({ page, limit }),
    }),
    prisma.source.count({ where }),
  ]);

  return { sources, total };
};

const findById = (id, db = prisma) =>
  db.source.findUnique({ where: { id } });

const findByIdWithUsage = (id, db = prisma) =>
  db.source.findUnique({ where: { id }, include: USAGE_COUNT });

const create = (data, db = prisma) =>
  db.source.create({ data });

const update = (id, data, db = prisma) =>
  db.source.update({ where: { id }, data });

const remove = (id, db = prisma) =>
  db.source.delete({ where: { id } });

export { findPage, findById, findByIdWithUsage, create, update, remove };
