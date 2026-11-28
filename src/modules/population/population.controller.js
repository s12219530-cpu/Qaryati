import * as service from "./population.service.js";

// Express 5 forwards rejected promises to the shared error handler,
// so handlers contain no try/catch and errors share one response format.

const getPopulationHistory = async (req, res) => {
  const { villageId } = req.validated.params;
  const items = await service.getPopulationHistory(villageId);

  return res.json({ data: items });
};

const getPopulationRecord = async (req, res) => {
  const { villageId, recordId } = req.validated.params;
  const item = await service.getPopulationRecord(villageId, recordId);

  return res.json({ data: item });
};

const createPopulationRecord = async (req, res) => {
  const { villageId } = req.validated.params;
  const item = await service.createPopulationRecord(
    villageId,
    req.validated.body,
    req.user.id,
  );

  return res
    .location(`${req.baseUrl}/${item.id}`)
    .status(201)
    .json({ data: item });
};

const updatePopulationRecord = async (req, res) => {
  const { villageId, recordId } = req.validated.params;
  const item = await service.updatePopulationRecord(
    villageId,
    recordId,
    req.validated.body,
    req.user.id,
  );

  return res.json({ data: item });
};

const deletePopulationRecord = async (req, res) => {
  const { villageId, recordId } = req.validated.params;
  await service.deletePopulationRecord(villageId, recordId, req.user.id);

  return res.json({
    message: "Population record deleted successfully",
    data: { id: recordId },
  });
};

export {
  getPopulationHistory,
  getPopulationRecord,
  createPopulationRecord,
  updatePopulationRecord,
  deletePopulationRecord,
};