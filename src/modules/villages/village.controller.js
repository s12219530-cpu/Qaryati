import * as villageService from "./village.service.js";

const getVillages = async (req, res) => {
  const villages = await villageService.getAllVillages();
  res.status(200).json({ data: villages });
};

const getVillageById = async (req, res) => {
  const village = await villageService.getVillageById(Number(req.params.id));
  res.status(200).json({ data: village });
};

const createVillage = async (req, res) => {
  const village = await villageService.createVillage(req.body);
  res.location(`/v1/villages/${village.id}`).status(201).json({ data: village });
};

const updateVillage = async (req, res) => {
  const village = await villageService.updateVillage(Number(req.params.id), req.body);
  res.status(200).json({ data: village });
};

const deleteVillage = async (req, res) => {
  const id = Number(req.params.id);
  await villageService.deleteVillage(id);
  res.status(200).json({
    message: "Village deleted successfully",
    data: { id },
  });
};

export { getVillages, getVillageById, createVillage, updateVillage, deleteVillage };
