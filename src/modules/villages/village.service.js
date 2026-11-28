import * as villageRepository from "./village.repository.js";
import * as auditService from "../audit/audit.service.js";
import { withTransaction } from "../../config/db.js";
import { AppError } from "../../utils/AppError.js";
import { buildPaginationMeta } from "../../utils/pagination.js";

const ENTITY = "Village";
const { AuditAction } = auditService;

const villageNotFound = () => AppError.notFound("Village not found");

const mapWriteError = (error) => {
  if (error.code === "P2025") return villageNotFound();

  if (error.code === "P2003") {
    return AppError.conflict(
      "FOREIGN_KEY_CONFLICT",
      "Related data changed or prevents this operation"
    );
  }

  return error;
};

/** Runs `work(tx)` in a transaction and maps Prisma errors to API errors. */
const inTransaction = async (work) => {
  try {
    return await withTransaction(work);
  } catch (error) {
    throw mapWriteError(error);
  }
};

const requireGovernorate = async (governorateId, db) => {
  if (!(await villageRepository.governorateExists(governorateId, db))) {
    throw AppError.notFound("Governorate not found");
  }
};

const requireMunicipalityInGovernorate = async (municipalityId, governorateId, db) => {
  if (municipalityId == null) return;
  const municipality = await villageRepository.findMunicipalityGovernorate(municipalityId, db);
  if (!municipality) throw AppError.notFound("Municipality not found");
  if (municipality.governorateId !== governorateId) {
    throw AppError.conflict(
      "MUNICIPALITY_GOVERNORATE_MISMATCH",
      "Municipality must belong to the village's governorate"
    );
  }
};

const citationFields = ["nameOrigin", "historicalOverview"];

const validateCitations = async (before, changes, db) => {
  const ids = new Set();

  for (const field of citationFields) {
    const sourceField = field + "SourceId";
    if (changes[field] === undefined && changes[sourceField] === undefined) continue;

    const sourceId = changes[sourceField] === undefined ? before[sourceField] : changes[sourceField];
    if (sourceId == null) continue;
    const value = changes[field] === undefined ? before[field] : changes[field];
    if (!value?.trim()) {
      throw AppError.badRequest(field + " must contain text when a source is attached");
    }
    ids.add(sourceId);
  }

  if (ids.size && (await villageRepository.findCitationSources([...ids], db)).length !== ids.size) {
    throw AppError.notFound("Citation source not found");
  }
};

const paginate = async (query, options) => {
  const { villages, total } = await villageRepository.findPage(query, options);

  return { villages, pagination: buildPaginationMeta(total, query) };
};

// ---------- Reads ----------

const listApprovedVillages = (query) =>
  paginate({ ...query, status: "APPROVED" }, { publicView: true });

const listUserSubmissions = (userId, query) =>
  paginate({ ...query, submittedById: userId });

const listReviewQueue = (query) =>
  paginate(query);

const getApprovedVillage = async (id) => {
  const village = await villageRepository.findApprovedById(id);

  if (!village) throw villageNotFound();

  return village;
};

/**
 * Approved villages within `radiusKm` of an approved village, nearest first.
 * Distances are rounded to 10 m; the origin itself is excluded.
 */
const getNearbyVillages = async (id, { radiusKm, limit }) => {
  const origin = await getApprovedVillage(id);

  if (origin.latitude === null || origin.longitude === null) {
    throw new AppError(
      422,
      "COORDINATES_MISSING",
      "This village has no coordinates, so nearby villages cannot be calculated"
    );
  }

  const latitude = Number(origin.latitude);
  const longitude = Number(origin.longitude);

  const villages = await villageRepository.findNearby({
    originId: id,
    latitude,
    longitude,
    radiusKm,
    limit,
  });

  return {
    origin: {
      id: origin.id,
      arabicName: origin.arabicName,
      englishName: origin.englishName,
      latitude,
      longitude,
    },
    radiusKm,
    villages: villages.map((village) => ({
      ...village,
      distanceKm: Math.round(village.distanceKm * 100) / 100,
    })),
  };
};

// ---------- Writes ----------

const submitVillage = (data, submitterId) =>
  inTransaction(async (tx) => {
    await requireGovernorate(data.governorateId, tx);
    await requireMunicipalityInGovernorate(data.municipalityId, data.governorateId, tx);
    await validateCitations({}, data, tx);
    const village = await villageRepository.create(
      { ...data, status: "PENDING", submittedById: submitterId },
      tx
    );

    await auditService.record(tx, {
      actorId: submitterId,
      action: AuditAction.CREATE,
      entityType: ENTITY,
      after: village,
    });

    return village;
  });

const updateVillage = (id, data, actorId) =>
  inTransaction(async (tx) => {
    const before = await villageRepository.findByIdForUpdate(id, tx);
    if (!before) throw villageNotFound();

    if (data.governorateId !== undefined) {
      await requireGovernorate(data.governorateId, tx);
    }
    if (data.municipalityId !== undefined || data.governorateId !== undefined) {
      const municipalityId = data.municipalityId === undefined
        ? before.municipalityId
        : data.municipalityId;
      await requireMunicipalityInGovernorate(municipalityId, data.governorateId ?? before.governorateId, tx);
    }

    await validateCitations(before, data, tx);
    const village = await villageRepository.update(id, data, tx);

    await auditService.record(tx, {
      actorId,
      action: AuditAction.UPDATE,
      entityType: ENTITY,
      before,
      after: village,
    });

    return village;
  });

const deleteVillage = (id, actorId) =>
  inTransaction(async (tx) => {
    const before = await villageRepository.remove(id, tx);

    await auditService.record(tx, {
      actorId,
      action: AuditAction.DELETE,
      entityType: ENTITY,
      before,
      description: "Cascades to village subresources, including nearby-city links",
    });
  });

// ---------- Moderation ----------

const review = (id, reviewerId, action, reviewData) =>
  inTransaction(async (tx) => {
    const before = await villageRepository.findById(id, tx);
    if (!before) throw villageNotFound();

    const village = await villageRepository.reviewPending(id, reviewData, tx);

    if (!village) {
      throw AppError.conflict(
        "ALREADY_REVIEWED",
        "Only pending villages can be approved or rejected"
      );
    }

    await auditService.record(tx, {
      actorId: reviewerId,
      action,
      entityType: ENTITY,
      before,
      after: village,
    });

    return village;
  });

const approveVillage = (id, reviewerId) =>
  review(id, reviewerId, AuditAction.APPROVE, {
    status: "APPROVED",
    reviewedById: reviewerId,
    rejectionReason: null,
  });

const rejectVillage = (id, reviewerId, reason) =>
  review(id, reviewerId, AuditAction.REJECT, {
    status: "REJECTED",
    reviewedById: reviewerId,
    rejectionReason: reason,
  });

export {
  listApprovedVillages,
  listUserSubmissions,
  listReviewQueue,
  getApprovedVillage,
  getNearbyVillages,
  submitVillage,
  updateVillage,
  deleteVillage,
  approveVillage,
  rejectVillage,
};
