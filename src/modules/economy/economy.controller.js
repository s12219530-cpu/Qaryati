import * as service from "./economy.service.js";

// Express 5 forwards rejected promises to the shared error handler,
// so handlers contain no try/catch and errors share one response format.

const getEconomicActivities = async (req, res) => {
  const { villageId } = req.validated.params;
  const items = await service.getEconomicActivities(villageId);

  return res.json({ data: items });
};

const getEconomicActivity = async (req, res) => {
  const { villageId, activityId } = req.validated.params;
  const item = await service.getEconomicActivity(villageId, activityId);

  return res.json({ data: item });
};

const createEconomicActivity = async (req, res) => {
  const { villageId } = req.validated.params;
  const item = await service.createEconomicActivity(
    villageId,
    req.validated.body,
    req.user.id,
  );

  return res
    .location(`${req.baseUrl}/${item.id}`)
    .status(201)
    .json({ data: item });
};

const updateEconomicActivity = async (req, res) => {
  const { villageId, activityId } = req.validated.params;
  const item = await service.updateEconomicActivity(
    villageId,
    activityId,
    req.validated.body,
    req.user.id,
  );

  return res.json({ data: item });
};

const deleteEconomicActivity = async (req, res) => {
  const { villageId, activityId } = req.validated.params;
  await service.deleteEconomicActivity(villageId, activityId, req.user.id);

  return res.json({
    message: "Economic activity deleted successfully",
    data: { id: activityId },
  });
};

export {
  getEconomicActivities,
  getEconomicActivity,
  createEconomicActivity,
  updateEconomicActivity,
  deleteEconomicActivity,
};