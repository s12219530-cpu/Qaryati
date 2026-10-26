import * as villageService from "./village.service.js";

const getVillages = async (req, res) => {
  const result = await villageService.getAllVillages(
    res.locals.villageQuery
  );

  return res.status(200).json({
    data: result.villages,
    pagination: {
      total: result.total,
      page: result.page,
      limit: result.limit,
      totalPages: result.totalPages,
    },
  });
};

const getVillageById = async (req, res) => {
  const village = await villageService.getVillageById(
    Number(req.params.id)
  );

  return res.status(200).json({ data: village });
};

const createVillage = async (req, res) => {
  const village = await villageService.createVillage(req.body);

  return res
    .location(`/v1/villages/${village.id}`)
    .status(201)
    .json({ data: village });
};

const updateVillage = async (req, res) => {
  const village = await villageService.updateVillage(
    Number(req.params.id),
    req.body
  );

  return res.status(200).json({ data: village });
};

const deleteVillage = async (req, res) => {
  const id = Number(req.params.id);

  await villageService.deleteVillage(id);

  return res.status(200).json({
    message: "Village deleted successfully",
    data: { id },
  });
};

export {
  getVillages,
  getVillageById,
  createVillage,
  updateVillage,
  deleteVillage,
};