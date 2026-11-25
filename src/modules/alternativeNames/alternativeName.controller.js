import * as service from "./alternativeName.service.js";

const listNames = async (req, res) => {
  const { villageId } = req.validated.params;
  const { names, pagination } = await service.listNames(
    villageId,
    req.validated.query,
  );

  return res.json({ data: names, pagination });
};

const getName = async (req, res) => {
  const { villageId, nameId } = req.validated.params;
  const name = await service.getName(villageId, nameId);

  return res.json({ data: name });
};

const createName = async (req, res) => {
  const { villageId } = req.validated.params;
  const name = await service.createName(
    villageId,
    req.validated.body,
    req.user.id,
  );

  return res
    .location(`${req.baseUrl}/${name.id}`)
    .status(201)
    .json({ data: name });
};

const updateName = async (req, res) => {
  const { villageId, nameId } = req.validated.params;
  const name = await service.updateName(
    villageId,
    nameId,
    req.validated.body,
    req.user.id,
  );

  return res.json({ data: name });
};

const deleteName = async (req, res) => {
  const { villageId, nameId } = req.validated.params;
  await service.deleteName(villageId, nameId, req.user.id);

  return res.status(204).end();
};

export { listNames, getName, createName, updateName, deleteName };