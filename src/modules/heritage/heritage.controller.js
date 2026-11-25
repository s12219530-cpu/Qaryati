import * as service from "./heritage.service.js";

const listItems = async (req, res) => {
  const { villageId } = req.validated.params;
  const { items, pagination } = await service.listItems(
    villageId,
    req.validated.query,
  );

  return res.json({ data: items, pagination });
};

const getItem = async (req, res) => {
  const { villageId, itemId } = req.validated.params;
  const item = await service.getItem(villageId, itemId);

  return res.json({ data: item });
};

const createItem = async (req, res) => {
  const { villageId } = req.validated.params;
  const item = await service.createItem(
    villageId,
    req.validated.body,
    req.user.id,
  );

  return res
    .location(`${req.baseUrl}/${item.id}`)
    .status(201)
    .json({ data: item });
};

const updateItem = async (req, res) => {
  const { villageId, itemId } = req.validated.params;
  const item = await service.updateItem(
    villageId,
    itemId,
    req.validated.body,
    req.user.id,
  );

  return res.json({ data: item });
};

const deleteItem = async (req, res) => {
  const { villageId, itemId } = req.validated.params;
  await service.deleteItem(villageId, itemId, req.user.id);

  return res.status(204).end();
};

export { listItems, getItem, createItem, updateItem, deleteItem };