import { prisma } from "../../config/db.js";

const PUBLIC_USER_FIELDS = {
  id: true,
  name: true,
  email: true,
  role: true,
  isActive: true,
  createdAt: true,
};

const findByEmailWithPassword = (email) =>
  prisma.user.findUnique({ where: { email } });

const findById = (id) =>
  prisma.user.findUnique({ where: { id }, select: PUBLIC_USER_FIELDS });

const create = (data) =>
  prisma.user.create({ data, select: PUBLIC_USER_FIELDS });

export { findByEmailWithPassword, findById, create };
