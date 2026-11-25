import * as service from "./facility.service.js";

const listFacilities = async (req, res) => {
  const { villageId } = req.validated.params;
  const { facilities, pagination } = await service.listFacilities(
    villageId,
    req.validated.query,
  );

  return res.json({ data: facilities, pagination });
};

const getFacility = async (req, res) => {
  const { villageId, facilityId } = req.validated.params;
  const facility = await service.getFacility(villageId, facilityId);

  return res.json({ data: facility });
};

const createFacility = async (req, res) => {
  const { villageId } = req.validated.params;
  const facility = await service.createFacility(
    villageId,
    req.validated.body,
    req.user.id,
  );

  return res
    .location(`${req.baseUrl}/${facility.id}`)
    .status(201)
    .json({ data: facility });
};

const updateFacility = async (req, res) => {
  const { villageId, facilityId } = req.validated.params;
  const facility = await service.updateFacility(
    villageId,
    facilityId,
    req.validated.body,
    req.user.id,
  );

  return res.json({ data: facility });
};

const deleteFacility = async (req, res) => {
  const { villageId, facilityId } = req.validated.params;
  await service.deleteFacility(villageId, facilityId, req.user.id);

  return res.status(204).end();
};

export {
  listFacilities,
  getFacility,
  createFacility,
  updateFacility,
  deleteFacility,
};