import * as service from "./villageRequest.service.js";

function handleError(res, error) {
  console.error("Village request error:", error);

  return res.status(error.status || 500).json({
    success: false,
    message: error.status ? error.message : "Internal server error"
  });
}

function parseId(value) {
  const id = Number(value);

  if (!Number.isSafeInteger(id) || id <= 0) {
    const error = new Error("Invalid request ID");
    error.status = 400;
    throw error;
  }

  return id;
}

export async function submit(req, res) {
  try {
    const request = await service.submitVillageRequest(
      req.body,
      req.user.id
    );

    return res.status(201).json({
      success: true,
      data: request
    });
  } catch (error) {
    return handleError(res, error);
  }
}

export async function getMy(req, res) {
  try {
    const requests = await service.getMyVillageRequests(req.user.id);

    return res.json({
      success: true,
      data: requests
    });
  } catch (error) {
    return handleError(res, error);
  }
}

export async function getAdmin(req, res) {
  try {
    const requests = await service.getAdminVillageRequests(
      req.query.status
    );

    return res.json({
      success: true,
      data: requests
    });
  } catch (error) {
    return handleError(res, error);
  }
}

export async function approve(req, res) {
  try {
    const id = parseId(req.params.id);

    const result = await service.approveVillageRequest(
      id,
      req.user.id
    );

    return res.json({
      success: true,
      message: "Village approved successfully",
      data: result
    });
  } catch (error) {
    return handleError(res, error);
  }
}

export async function reject(req, res) {
  try {
    const id = parseId(req.params.id);

    const result = await service.rejectVillageRequest(
      id,
      req.user.id,
      req.body.reason
    );

    return res.json({
      success: true,
      message: "Village request rejected",
      data: result
    });
  } catch (error) {
    return handleError(res, error);
  }
}