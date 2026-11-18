import * as villageRepository from "./village.repository.js";
import { AppError } from "../../utils/AppError.js";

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

const withWriteErrors = async (operation) => {
  try {
    return await operation();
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

  return {
    villages,
    pagination: {
      total,
      page: query.page,
      limit: query.limit,
      totalPages: Math.ceil(total / query.limit),
    },
  };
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

// ---------- Writes ----------

const submitVillage = async (data, submitterId) => {
  await requireGovernorate(data.governorateId);

  return withWriteErrors(() =>
    villageRepository.create({
      ...data,
      status: "PENDING",
      submittedById: submitterId,
    })
  );
};

const updateVillage = async (id, data) => {
  if (!(await villageRepository.findById(id))) throw villageNotFound();

  if (data.governorateId !== undefined) {
    await requireGovernorate(data.governorateId);
  }

  return withWriteErrors(() => villageRepository.update(id, data));
};

const deleteVillage = (id) =>
  withWriteErrors(() => villageRepository.remove(id));

// ---------- Moderation ----------

const review = async (id, reviewData) => {
  const village = await villageRepository.reviewPending(id, reviewData);

  if (village) return village;

  if (!(await villageRepository.findById(id))) throw villageNotFound();

  throw AppError.conflict(
    "ALREADY_REVIEWED",
    "Only pending villages can be approved or rejected"
  );
};

const approveVillage = (id, reviewerId) =>
  review(id, {
    status: "APPROVED",
    reviewedById: reviewerId,
    rejectionReason: null,
  });

const rejectVillage = (id, reviewerId, reason) =>
  review(id, {
    status: "REJECTED",
    reviewedById: reviewerId,
    rejectionReason: reason,
  });

export {
  listApprovedVillages,
  listUserSubmissions,
  listReviewQueue,
  getApprovedVillage,
  submitVillage,
  updateVillage,
  deleteVillage,
  approveVillage,
  rejectVillage,
};
