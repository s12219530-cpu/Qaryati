import * as populationService from "./population.service.js";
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

const getPopulationHistory = async (req, res) => {
  try {
    const villageId = Number(req.params.villageId);

    const records = await populationService.getPopulationHistory(
      villageId
    );

    return res.status(200).json({ data: records });
  } catch (error) {
    return handleError(res, error);
  }
};

const getPopulationRecord = async (req, res) => {
  try {
    const villageId = Number(req.params.villageId);
    const recordId = Number(req.params.recordId);

    const record = await populationService.getPopulationRecord(
      villageId,
      recordId
    );

    return res.status(200).json({ data: record });
  } catch (error) {
    return handleError(res, error);
  }
};

const createPopulationRecord = async (req, res) => {
  try {
    const villageId = Number(req.params.villageId);

    const record = await populationService.createPopulationRecord(
      villageId,
      req.body,
      req.user.id
    );

    return res
      .location(`/api/v1/villages/${villageId}/population/${record.id}`)
      .status(201)
      .json({ data: record });
  } catch (error) {
    return handleError(res, error);
  }
};

const updatePopulationRecord = async (req, res) => {
  try {
    const villageId = Number(req.params.villageId);
    const recordId = Number(req.params.recordId);

    const record = await populationService.updatePopulationRecord(
      villageId,
      recordId,
      req.body,
      req.user.id
    );

    return res.status(200).json({ data: record });
  } catch (error) {
    return handleError(res, error);
  }
};

const deletePopulationRecord = async (req, res) => {
  try {
    const villageId = Number(req.params.villageId);
    const recordId = Number(req.params.recordId);

    await populationService.deletePopulationRecord(
      villageId,
      recordId,
      req.user.id
    );

    return res.status(200).json({
      message: "Population record deleted successfully",
      data: { id: recordId },
    });
  } catch (error) {
    return handleError(res, error);
  }
};

export {
  getPopulationHistory,
  getPopulationRecord,
  createPopulationRecord,
  updatePopulationRecord,
  deletePopulationRecord,
};
