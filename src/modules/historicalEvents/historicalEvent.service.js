import * as repository from "./historicalEvent.repository.js";
import { withTransaction } from "../../config/db.js";
import { AuditAction, record } from "../audit/audit.service.js";
import { AppError } from "../../utils/AppError.js";
import { buildPaginationMeta } from "../../utils/pagination.js";

const ENTITY_TYPE = "HistoricalEvent";

const requireVillage = async (villageId, db) => {
  const village = await repository.findApprovedVillage(villageId, db);

  if (!village) {
    throw AppError.notFound("Village not found");
  }
};

const requireEvent = async (villageId, eventId, db) => {
  const event = await repository.findById(villageId, eventId, db);

  if (!event) {
    throw AppError.notFound("Historical event not found");
  }

  return event;
};

const validateSource = async (sourceId, db) => {
  if (sourceId == null) return;

  const source = await repository.findSource(sourceId, db);

  if (!source) {
    throw AppError.notFound("Source not found");
  }
};

const prepareEventData = (data, currentEvent) => {
  const changes = { ...data };

  if (data.eventDate !== undefined) {
    changes.eventDate = data.eventDate === null
      ? null
      : new Date(`${data.eventDate}T00:00:00.000Z`);
  }

  const nextDate = data.eventDate === undefined
    ? currentEvent?.eventDate
    : changes.eventDate;

  if (!nextDate) return changes;

  const yearFromDate = nextDate.getUTCFullYear();

  if (yearFromDate < 1 || yearFromDate > 9999) {
    throw AppError.badRequest("Event date must have a year between 1 and 9999");
  }

  if (data.eventYear !== undefined && data.eventYear !== yearFromDate) {
    throw AppError.badRequest("Event year must match the year of the event date");
  }

  changes.eventYear = yearFromDate;
  return changes;
};

const writeEvent = async (villageId, work) => {
  try {
    return await withTransaction(async (db) => {
      await requireVillage(villageId, db);
      return work(db);
    });
  } catch (error) {
    if (error.code === "P2025") {
      throw AppError.notFound("Historical event not found");
    }

    if (error.code === "P2003") {
      throw AppError.conflict(
        "FOREIGN_KEY_CONFLICT",
        "A related record changed or no longer exists",
      );
    }

    throw error;
  }
};

const listEvents = async (villageId, query) => {
  await requireVillage(villageId);
  const { events, total } = await repository.findPage(villageId, query);

  return { events, pagination: buildPaginationMeta(total, query) };
};

const getEvent = async (villageId, eventId) => {
  await requireVillage(villageId);
  return requireEvent(villageId, eventId);
};

const createEvent = (villageId, data, actorId) =>
  writeEvent(villageId, async (db) => {
    const changes = prepareEventData(data);
    await validateSource(changes.sourceId, db);

    const after = await repository.create(villageId, changes, db);

    await record(db, {
      actorId,
      action: AuditAction.CREATE,
      entityType: ENTITY_TYPE,
      after,
    });

    return after;
  });

const updateEvent = (villageId, eventId, data, actorId) =>
  writeEvent(villageId, async (db) => {
    const before = await requireEvent(villageId, eventId, db);
    const changes = prepareEventData(data, before);
    await validateSource(changes.sourceId, db);

    const after = await repository.update(villageId, eventId, changes, db);

    await record(db, {
      actorId,
      action: AuditAction.UPDATE,
      entityType: ENTITY_TYPE,
      before,
      after,
    });

    return after;
  });

const deleteEvent = (villageId, eventId, actorId) =>
  writeEvent(villageId, async (db) => {
    const before = await repository.remove(villageId, eventId, db);

    await record(db, {
      actorId,
      action: AuditAction.DELETE,
      entityType: ENTITY_TYPE,
      before,
    });
  });

export { listEvents, getEvent, createEvent, updateEvent, deleteEvent };