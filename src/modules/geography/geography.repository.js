import { prisma } from "../../config/db.js";
import { toPrismaPage } from "../../utils/pagination.js";

// Tables are selected by the configured routers, never by request input.
const findPlaces = async (model, { governorateId, search, page, limit }) => {
  const table = prisma[model];
  const where = {
    ...(governorateId !== undefined && { governorateId }),
    ...(search && {
      OR: [
        { arabicName: { contains: search, mode: "insensitive" } },
        { englishName: { contains: search, mode: "insensitive" } },
      ],
    }),
  };
  return prisma.$transaction([
    table.findMany({
      where,
      orderBy: [{ arabicName: "asc" }, { id: "asc" }],
      ...toPrismaPage({ page, limit }),
    }),
    table.count({ where }),
  ], { isolationLevel: "RepeatableRead" });
};

const findPlace = (model, id, db = prisma) =>
  db[model].findUnique({ where: { id } });

const createPlace = (model, data, db) => db[model].create({ data });

const approvedVillageExists = (id, db) =>
  db.village.findUnique({ where: { id, status: "APPROVED" }, select: { id: true } });

const findCityLinks = async (villageId, { page, limit }) =>
  prisma.$transaction(async (db) => {
    if (!(await approvedVillageExists(villageId, db))) return null;
    const where = { villageId };
    const rows = await db.villageNearbyCity.findMany({
      where,
      orderBy: { cityId: "asc" },
      include: { city: true },
      ...toPrismaPage({ page, limit }),
    });
    const total = await db.villageNearbyCity.count({ where });
    return [rows, total];
  }, { isolationLevel: "RepeatableRead" });

const createCityLink = (villageId, data, db) =>
  db.villageNearbyCity.create({ data: { villageId, ...data }, include: { city: true } });

const removeCityLink = (villageId, cityId, db) =>
  db.villageNearbyCity.delete({ where: { villageId_cityId: { villageId, cityId } } });

export {
  findPlaces, findPlace, createPlace, approvedVillageExists,
  findCityLinks, createCityLink, removeCityLink,
};
