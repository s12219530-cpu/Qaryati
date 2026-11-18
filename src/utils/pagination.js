import { z } from "zod";

const MAX_DATABASE_ID = 2147483647;

/** A query-string or path value that must be a positive integer ≤ max. */
const positiveIntegerString = (max = MAX_DATABASE_ID) =>
  z.string()
    .regex(/^[1-9]\d*$/, "Must be a positive integer")
    .transform(Number)
    .pipe(z.number().int().positive().max(max));

/** Shared list-endpoint query fields; spread into a module's query schema. */
const paginationQueryFields = {
  page: positiveIntegerString(100000).default(1),
  limit: positiveIntegerString(100).default(10),
};

const toPrismaPage = ({ page, limit }) => ({
  skip: (page - 1) * limit,
  take: limit,
});

const buildPaginationMeta = (total, { page, limit }) => ({
  total,
  page,
  limit,
  totalPages: Math.ceil(total / limit),
});

export {
  MAX_DATABASE_ID,
  positiveIntegerString,
  paginationQueryFields,
  toPrismaPage,
  buildPaginationMeta,
};
