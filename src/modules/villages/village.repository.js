import { prisma } from "../../config/db.js";
import { toPrismaPage } from "../../utils/pagination.js";
import { EARTH_RADIUS_KM, boundingBox } from "../../utils/geo.js";

// Moderation details are internal; public endpoints never expose them.
const PUBLIC_OMIT = {
  status: true,
  submittedById: true,
  reviewedById: true,
  reviewedAt: true,
  rejectionReason: true,
};

/**
 * Ids of villages that have an alternative name containing `search`.
 * Answered from the trigram index on AlternativeVillageName.name.
 */
const findIdsByAlternativeName = async (search) => {
  const rows = await prisma.alternativeVillageName.findMany({
    where: { name: { contains: search, mode: "insensitive" } },
    select: { villageId: true },
    distinct: ["villageId"],
  });

  return rows.map((row) => row.villageId);
};

/**
 * Name search matches the Arabic name, the English name, or any alternative
 * name. Alternative-name matches are resolved to ids first (see
 * findIdsByAlternativeName) instead of using a nested `some` filter: an OR
 * that contains a subquery stops PostgreSQL from combining the trigram
 * indexes, so every search scanned the whole table. With plain conditions
 * on both sides of the OR, it merges the indexes (BitmapOr) instead.
 * Evidence and measurements: docs/performance-report.md
 */
const buildSearchFilter = (search, alternativeNameIds) => ({
  OR: [
    { arabicName: { contains: search, mode: "insensitive" } },
    { englishName: { contains: search, mode: "insensitive" } },
    ...(alternativeNameIds.length > 0 ? [{ id: { in: alternativeNameIds } }] : []),
  ],
});

const buildWhere = async ({ search, governorateId, municipalityId, status, submittedById }) => ({
  ...(status && { status }),
  ...(submittedById !== undefined && { submittedById }),
  ...(governorateId !== undefined && { governorateId }),
  ...(municipalityId !== undefined && { municipalityId }),
  ...(search && buildSearchFilter(search, await findIdsByAlternativeName(search))),
});

const buildOrderBy = (sortBy, sortOrder) =>
  sortBy === "id"
    ? [{ id: sortOrder }]
    : [{ [sortBy]: sortOrder }, { id: "asc" }];

const findPage = async (
  { page, limit, sortBy, sortOrder, ...filters },
  { publicView = false } = {}
) => {
  const where = await buildWhere(filters);

  const [villages, total] = await prisma.$transaction(
    [
      prisma.village.findMany({
        where,
        orderBy: buildOrderBy(sortBy, sortOrder),
        ...toPrismaPage({ page, limit }),
        ...(publicView && { omit: PUBLIC_OMIT }),
      }),
      prisma.village.count({ where }),
    ],
    { isolationLevel: "RepeatableRead" }
  );

  return { villages, total };
};

const findById = (id, db = prisma) =>
  db.village.findUnique({ where: { id } });

// Lock the record before reading the state used for validation and auditing.
const findByIdForUpdate = async (id, db) => {
  const rows = await db.$queryRaw`SELECT id FROM "Village" WHERE id = ${id} FOR UPDATE`;
  return rows.length ? findById(id, db) : null;
};

const findCitationSources = (ids, db) =>
  db.source.findMany({ where: { id: { in: ids } }, select: { id: true } });

const findApprovedById = (id) =>
  prisma.village.findUnique({
    where: { id, status: "APPROVED" },
    omit: PUBLIC_OMIT,
  });

const governorateExists = async (id, db = prisma) =>
  (await db.governorate.count({ where: { id } })) > 0;

const findMunicipalityGovernorate = (id, db) =>
  db.municipality.findUnique({ where: { id }, select: { governorateId: true } });

const create = (data, db = prisma) =>
  db.village.create({ data });

const update = (id, data, db = prisma) =>
  db.village.update({ where: { id }, data });

const remove = (id, db = prisma) =>
  db.village.delete({ where: { id } });

/**
 * Approved villages within `radiusKm` of a point, nearest first.
 *
 * Raw SQL because the ordering key is a computed great-circle (haversine)
 * distance, which Prisma's query builder cannot express. All values are
 * passed as bound parameters by the tagged template, never concatenated.
 *
 * The BETWEEN bounding box is a cheap pre-filter on plain column ranges, so
 * the trigonometry only runs for nearby candidates; the outer WHERE then
 * trims the box's corners down to the true circle.
 */
const findNearby = ({ originId, latitude, longitude, radiusKm, limit }) => {
  const box = boundingBox(latitude, longitude, radiusKm);

  return prisma.$queryRaw`
    SELECT id, "arabicName", "englishName", "governorateId",
           latitude, longitude, "distanceKm"
    FROM (
      SELECT id, "arabicName", "englishName", "governorateId",
             latitude::float8  AS latitude,
             longitude::float8 AS longitude,
             -- least(1, …) guards asin against float rounding just above 1
             2 * ${EARTH_RADIUS_KM}::float8 * asin(least(1, sqrt(
               power(sin(radians(latitude::float8 - ${latitude}::float8) / 2), 2)
               + cos(radians(${latitude}::float8))
               * cos(radians(latitude::float8))
               * power(sin(radians(longitude::float8 - ${longitude}::float8) / 2), 2)
             ))) AS "distanceKm"
      FROM "Village"
      WHERE status = 'APPROVED'
        AND id <> ${originId}
        AND latitude  BETWEEN ${box.minLatitude}  AND ${box.maxLatitude}
        AND longitude BETWEEN ${box.minLongitude} AND ${box.maxLongitude}
    ) AS candidates
    WHERE "distanceKm" <= ${radiusKm}::float8
    ORDER BY "distanceKm", id
    LIMIT ${limit}
  `;
};

/**
 * Atomically moves a PENDING village to a reviewed state. The status
 * condition in the WHERE clause prevents two admins reviewing it twice.
 * Returns the updated village, or null when nothing was PENDING.
 */
const reviewPending = async (id, reviewData, db = prisma) => {
  const { count } = await db.village.updateMany({
    where: { id, status: "PENDING" },
    data: { ...reviewData, reviewedAt: new Date() },
  });

  return count === 1 ? findById(id, db) : null;
};

export {
  findPage,
  findById,
  findByIdForUpdate,
  findCitationSources,
  findApprovedById,
  findNearby,
  governorateExists,
  findMunicipalityGovernorate,
  create,
  update,
  remove,
  reviewPending,
};
