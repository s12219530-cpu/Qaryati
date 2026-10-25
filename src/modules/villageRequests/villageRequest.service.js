import { prisma } from "../../config/db.js";

const villageFields = [
  "arabicName",
  "englishName",
  "nameOrigin",
  "locationDescription",
  "latitude",
  "longitude",
  "elevation",
  "landArea",
  "historicalOverview",
  "governorateId"
];

function validateVillage(data) {
  if (
    typeof data.arabicName !== "string" ||
    !data.arabicName.trim() ||
    typeof data.englishName !== "string" ||
    !data.englishName.trim()
  ) {
    const error = new Error("Arabic and English village names are required");
    error.status = 400;
    throw error;
  }

  if (!Number.isInteger(data.governorateId) || data.governorateId <= 0) {
    const error = new Error("Valid governorateId is required");
    error.status = 400;
    throw error;
  }

  for (const field of ["latitude", "longitude", "elevation", "landArea"]) {
    if (
      data[field] !== undefined &&
      data[field] !== null &&
      (typeof data[field] !== "number" || !Number.isFinite(data[field]))
    ) {
      const error = new Error(`${field} must be a valid number`);
      error.status = 400;
      throw error;
    }
  }

  if (
    (data.latitude != null && (data.latitude < -90 || data.latitude > 90)) ||
    (data.longitude != null && (data.longitude < -180 || data.longitude > 180))
  ) {
    const error = new Error("Invalid coordinates");
    error.status = 400;
    throw error;
  }

  for (const field of [
    "nameOrigin",
    "locationDescription",
    "historicalOverview"
  ]) {
    if (
      data[field] !== undefined &&
      data[field] !== null &&
      typeof data[field] !== "string"
    ) {
      const error = new Error(`${field} must be a string`);
      error.status = 400;
      throw error;
    }
  }
}

function extractVillageData(body) {
  const data = {};

  for (const field of villageFields) {
    if (body[field] !== undefined) {
      data[field] = body[field];
    }
  }

  if (typeof data.arabicName === "string") {
    data.arabicName = data.arabicName.trim();
  }

  if (typeof data.englishName === "string") {
    data.englishName = data.englishName.trim();
  }

  return data;
}

export async function submitVillageRequest(body, userId) {
  const data = extractVillageData(body);
  validateVillage(data);

  const governorate = await prisma.governorate.findUnique({
    where: { id: data.governorateId }
  });

  if (!governorate) {
    const error = new Error("Governorate not found");
    error.status = 404;
    throw error;
  }

  return prisma.villageRequest.create({
    data: {
      ...data,
      submittedById: userId
    }
  });
}

export async function getMyVillageRequests(userId) {
  return prisma.villageRequest.findMany({
    where: { submittedById: userId },
    orderBy: { createdAt: "desc" }
  });
}

export async function getAdminVillageRequests(status) {
  const allowed = ["PENDING", "APPROVED", "REJECTED"];

  if (status && !allowed.includes(status)) {
    const error = new Error("Invalid request status");
    error.status = 400;
    throw error;
  }

  return prisma.villageRequest.findMany({
    where: status ? { status } : {},
    orderBy: { createdAt: "desc" }
  });
}

export async function approveVillageRequest(id, adminId) {
  return prisma.$transaction(async (tx) => {
    const updated = await tx.villageRequest.updateMany({
      where: {
        id,
        status: "PENDING"
      },
      data: {
        status: "APPROVED",
        reviewedById: adminId,
        reviewedAt: new Date()
      }
    });

    if (updated.count !== 1) {
      const error = new Error("Request not found or already reviewed");
      error.status = 409;
      throw error;
    }

    const request = await tx.villageRequest.findUnique({
      where: { id }
    });

    const village = await tx.village.create({
      data: Object.fromEntries(
        villageFields.map((field) => [field, request[field]])
      )
    });

    return { request, village };
  });
}

export async function rejectVillageRequest(id, adminId, reason) {
  if (
    typeof reason !== "string" ||
    !reason.trim()
  ) {
    const error = new Error("Rejection reason is required");
    error.status = 400;
    throw error;
  }

  const result = await prisma.villageRequest.updateMany({
    where: {
      id,
      status: "PENDING"
    },
    data: {
      status: "REJECTED",
      reviewedById: adminId,
      reviewedAt: new Date(),
      rejectionReason: reason.trim()
    }
  });

  if (result.count !== 1) {
    const error = new Error("Request not found or already reviewed");
    error.status = 409;
    throw error;
  }

  return prisma.villageRequest.findUnique({
    where: { id }
  });
}