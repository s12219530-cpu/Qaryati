import { withTransaction } from "../../config/db.js";
import { AuditAction, record } from "../audit/audit.service.js";
import { AppError } from "../../utils/AppError.js";
import { buildPaginationMeta } from "../../utils/pagination.js";
import * as repository from "./geography.repository.js";

const linkEntity = "VillageNearbyCity";
const villageNotFound = () => AppError.notFound("Village not found");

const auditedWrite = async (work, { conflict, missing }) => {
  try {
    return await withTransaction(work);
  } catch (error) {
    if (error.code === "P2002" && conflict) throw conflict();
    if (error.code === "P2025" && missing) throw missing();
    if (error.code === "P2003") {
      throw AppError.conflict("FOREIGN_KEY_CONFLICT", "Related data changed or no longer exists");
    }
    throw error;
  }
};

const listPlaces = async (model, query) => {
  const [places, total] = await repository.findPlaces(model, query);
  return { data: places, pagination: buildPaginationMeta(total, query) };
};

const getPlace = async ({ model, entityType }, id) => {
  const place = await repository.findPlace(model, id);
  if (!place) throw AppError.notFound(entityType + " not found");
  return place;
};

const createPlace = ({ model, entityType }, data, actorId) =>
  auditedWrite(async (db) => {
    if (!(await db.governorate.findUnique({
      where: { id: data.governorateId },
      select: { id: true },
    }))) {
      throw AppError.notFound("Governorate not found");
    }
    const after = await repository.createPlace(model, data, db);
    await record(db, { actorId, action: AuditAction.CREATE, entityType, after });
    return after;
  }, {
    conflict: () => AppError.conflict(
      "DUPLICATE_PLACE", entityType + " with this Arabic name already exists in that governorate"
    ),
  });

const listCityLinks = async (villageId, query) => {
  const result = await repository.findCityLinks(villageId, query);
  if (!result) throw villageNotFound();
  const [data, total] = result;
  return { data, pagination: buildPaginationMeta(total, query) };
};

const requireApprovedVillage = async (villageId, db) => {
  if (!(await repository.approvedVillageExists(villageId, db))) throw villageNotFound();
};

const addCityLink = (villageId, data, actorId) =>
  auditedWrite(async (db) => {
    await requireApprovedVillage(villageId, db);
    if (!(await repository.findPlace("city", data.cityId, db))) {
      throw AppError.notFound("City not found");
    }
    const after = await repository.createCityLink(villageId, data, db);
    await record(db, { actorId, action: AuditAction.CREATE, entityType: linkEntity, after });
    return after;
  }, {
    conflict: () => AppError.conflict("DUPLICATE_CITY_LINK", "The city is already linked to this village"),
  });

const deleteCityLink = (villageId, cityId, actorId) =>
  auditedWrite(async (db) => {
    await requireApprovedVillage(villageId, db);
    const before = await repository.removeCityLink(villageId, cityId, db);
    await record(db, { actorId, action: AuditAction.DELETE, entityType: linkEntity, before });
    return before.id;
  }, { missing: () => AppError.notFound("Nearby-city link not found") });

export { listPlaces, getPlace, createPlace, listCityLinks, addCityLink, deleteCityLink };
