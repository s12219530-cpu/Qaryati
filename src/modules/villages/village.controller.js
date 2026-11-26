import * as villageService from "./village.service.js";

// Express 5 forwards rejected promises to the global error handler,
// so controllers only translate between HTTP and the service layer.

const sendPage = (res, { villages, pagination }) =>
  res.status(200).json({ data: villages, pagination });

const listVillages = async (req, res) =>
  sendPage(res, await villageService.listApprovedVillages(req.validated.query));

const listMySubmissions = async (req, res) =>
  sendPage(
    res,
    await villageService.listUserSubmissions(req.user.id, req.validated.query)
  );

const listReviewQueue = async (req, res) =>
  sendPage(res, await villageService.listReviewQueue(req.validated.query));

const getVillage = async (req, res) => {
  const village = await villageService.getApprovedVillage(req.validated.params.id);

  return res.status(200).json({ data: village });
};

const getNearbyVillages = async (req, res) => {
  const { origin, radiusKm, villages } = await villageService.getNearbyVillages(
    req.validated.params.id,
    req.validated.query
  );

  return res.status(200).json({
    data: villages,
    meta: { origin, radiusKm, count: villages.length },
  });
};

const submitVillage = async (req, res) => {
  const village = await villageService.submitVillage(
    req.validated.body,
    req.user.id
  );

  return res.status(201).json({
    message: "Village submitted and awaiting admin approval",
    data: village,
  });
};

const updateVillage = async (req, res) => {
  const village = await villageService.updateVillage(
    req.validated.params.id,
    req.validated.body,
    req.user.id
  );

  return res.status(200).json({ data: village });
};

const deleteVillage = async (req, res) => {
  const { id } = req.validated.params;

  await villageService.deleteVillage(id, req.user.id);

  return res.status(200).json({
    message: "Village deleted successfully",
    data: { id },
  });
};

const approveVillage = async (req, res) => {
  const village = await villageService.approveVillage(
    req.validated.params.id,
    req.user.id
  );

  return res
    .location(`/api/v1/villages/${village.id}`)
    .status(200)
    .json({ message: "Village approved", data: village });
};

const rejectVillage = async (req, res) => {
  const village = await villageService.rejectVillage(
    req.validated.params.id,
    req.user.id,
    req.validated.body.reason
  );

  return res.status(200).json({ message: "Village rejected", data: village });
};

export {
  listVillages,
  listMySubmissions,
  listReviewQueue,
  getVillage,
  getNearbyVillages,
  submitVillage,
  updateVillage,
  deleteVillage,
  approveVillage,
  rejectVillage,
};
