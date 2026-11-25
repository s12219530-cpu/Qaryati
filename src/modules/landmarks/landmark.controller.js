import * as service from "./landmark.service.js";

const listLandmarks = async (req, res) => {
  const { villageId } = req.validated.params;
  const { landmarks, pagination } = await service.listLandmarks(
    villageId,
    req.validated.query,
  );

  return res.json({ data: landmarks, pagination });
};

const getLandmark = async (req, res) => {
  const { villageId, landmarkId } = req.validated.params;
  const landmark = await service.getLandmark(villageId, landmarkId);

  return res.json({ data: landmark });
};

const createLandmark = async (req, res) => {
  const { villageId } = req.validated.params;
  const landmark = await service.createLandmark(
    villageId,
    req.validated.body,
    req.user.id,
  );

  return res
    .location(`${req.baseUrl}/${landmark.id}`)
    .status(201)
    .json({ data: landmark });
};

const updateLandmark = async (req, res) => {
  const { villageId, landmarkId } = req.validated.params;
  const landmark = await service.updateLandmark(
    villageId,
    landmarkId,
    req.validated.body,
    req.user.id,
  );

  return res.json({ data: landmark });
};

const deleteLandmark = async (req, res) => {
  const { villageId, landmarkId } = req.validated.params;
  await service.deleteLandmark(villageId, landmarkId, req.user.id);

  return res.status(204).end();
};

export {
  listLandmarks,
  getLandmark,
  createLandmark,
  updateLandmark,
  deleteLandmark,
};