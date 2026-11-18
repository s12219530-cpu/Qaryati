import { prisma } from "../../config/db.js";
import { toPrismaPage } from "../../utils/pagination.js";

/** `db` is the transaction client so the entry commits with the change. */
const create = (data, db = prisma) =>
  db.auditLog.create({ data });

const buildWhere = ({ entityType, entityId, userId, action, from, to }) => ({
  ...(entityType && { entityType }),
  ...(entityId !== undefined && { entityId }),
  ...(userId !== undefined && { userId }),
  ...(action && { action }),
  ...((from || to) && {
    createdAt: { ...(from && { gte: from }), ...(to && { lte: to }) },
  }),
});

const findPage = async ({ page, limit, sortOrder, ...filters }) => {
  const where = buildWhere(filters);

  const [logs, total] = await prisma.$transaction([
    prisma.auditLog.findMany({
      where,
      orderBy: [{ createdAt: sortOrder }, { id: sortOrder }],
      ...toPrismaPage({ page, limit }),
      include: { user: { select: { id: true, name: true, role: true } } },
    }),
    prisma.auditLog.count({ where }),
  ]);

  return { logs, total };
};

export { create, findPage };
