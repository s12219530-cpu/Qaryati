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

const requireGovernorate = async (governorateId) => {
  if (!(await villageRepository.governorateExists(governorateId))) {
    throw AppError.notFound("Governorate not found");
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

const submitVillage = async (data, submitterId) => {
  await requireGovernorate(data.governorateId);

  return inTransaction(async (tx) => {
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
};

const updateVillage = async (id, data, actorId) => {
  if (data.governorateId !== undefined) {
    await requireGovernorate(data.governorateId);
  }

  return inTransaction(async (tx) => {
    const before = await villageRepository.findById(id, tx);
    if (!before) throw villageNotFound();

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
};

const deleteVillage = (id, actorId) =>
  inTransaction(async (tx) => {
    const before = await villageRepository.remove(id, tx);

    await auditService.record(tx, {
      actorId,
      action: AuditAction.DELETE,
      entityType: ENTITY,
      before,
      description: "Cascades to the village's population, agriculture, and economy records",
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
