import * as sourceService from "./source.service.js";

const listSources = async (req, res) => {
  const { sources, pagination } = await sourceService.listSources(
    req.validated.query
  );

  return res.status(200).json({ data: sources, pagination });
};

const getSource = async (req, res) => {
  const source = await sourceService.getSource(req.validated.params.id);

  return res.status(200).json({ data: source });
};

const createSource = async (req, res) => {
  const source = await sourceService.createSource(
    req.validated.body,
    req.user.id
  );

  return res
    .location(`/api/v1/sources/${source.id}`)
    .status(201)
    .json({ data: source });
};

const updateSource = async (req, res) => {
  const source = await sourceService.updateSource(
    req.validated.params.id,
    req.validated.body,
    req.user.id
  );

  return res.status(200).json({ data: source });
};

const deleteSource = async (req, res) => {
  const { id } = req.validated.params;

  await sourceService.deleteSource(id, req.user.id);

  return res.status(200).json({
    message: "Source deleted successfully",
    data: { id },
  });
};

export { listSources, getSource, createSource, updateSource, deleteSource };
