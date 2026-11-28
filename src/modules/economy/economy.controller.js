import * as economyService from "./economy.service.js";
import { logUnexpectedError } from "../../middleware/requestContext.js";

const handleError = (res, error) => {
  if (!error.status) {
    logUnexpectedError(res, error);
  }

  return res.status(error.status || 500).json({
    error: {
      code: error.status ? error.code : "INTERNAL_SERVER_ERROR",
      message: error.status
        ? error.message
        : "Internal server error",
    },
  });
};

const getEconomicActivities = async (req, res) => {
  try {
    const villageId = Number(req.params.villageId);

    const activities =
      await economyService.getEconomicActivities(villageId);

    return res.status(200).json({ data: activities });
  } catch (error) {
    return handleError(res, error);
  }
};

const getEconomicActivity = async (req, res) => {
  try {
    const villageId = Number(req.params.villageId);
    const activityId = Number(req.params.activityId);

    const activity = await economyService.getEconomicActivity(
      villageId,
      activityId
    );

    return res.status(200).json({ data: activity });
  } catch (error) {
    return handleError(res, error);
  }
};

const createEconomicActivity = async (req, res) => {
  try {
    const villageId = Number(req.params.villageId);

    const activity = await economyService.createEconomicActivity(
      villageId,
      req.body,
      req.user.id
    );

    return res
      .location(
        `/api/v1/villages/${villageId}/economy/${activity.id}`
      )
      .status(201)
      .json({ data: activity });
  } catch (error) {
    return handleError(res, error);
  }
};

const updateEconomicActivity = async (req, res) => {
  try {
    const villageId = Number(req.params.villageId);
    const activityId = Number(req.params.activityId);

    const activity = await economyService.updateEconomicActivity(
      villageId,
      activityId,
      req.body,
      req.user.id
    );

    return res.status(200).json({ data: activity });
  } catch (error) {
    return handleError(res, error);
  }
};

const deleteEconomicActivity = async (req, res) => {
  try {
    const villageId = Number(req.params.villageId);
    const activityId = Number(req.params.activityId);

    await economyService.deleteEconomicActivity(
      villageId,
      activityId,
      req.user.id
    );

    return res.status(200).json({
      message: "Economic activity deleted successfully",
      data: { id: activityId },
    });
  } catch (error) {
    return handleError(res, error);
  }
};

export {
  getEconomicActivities,
  getEconomicActivity,
  createEconomicActivity,
  updateEconomicActivity,
  deleteEconomicActivity,
};
