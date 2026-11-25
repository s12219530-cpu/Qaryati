import * as service from "./governorate.service.js";

const listGovernorates = async (req, res) => {
  const { governorates, pagination } = await service.listGovernorates(
    req.validated.query,
  );

  return res.json({ data: governorates, pagination });
};

const getGovernorate = async (req, res) => {
  const { governorateId } = req.validated.params;
  const governorate = await service.getGovernorate(governorateId);

  return res.json({ data: governorate });
};

export { listGovernorates, getGovernorate };