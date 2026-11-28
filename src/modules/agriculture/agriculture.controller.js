import * as service from "./agriculture.service.js";

// Express 5 forwards rejected promises to the shared error handler,
// so handlers contain no try/catch and errors share one response format.

const getAgriculturalProducts = async (req, res) => {
  const { villageId } = req.validated.params;
  const items = await service.getAgriculturalProducts(villageId);

  return res.json({ data: items });
};

const getAgriculturalProduct = async (req, res) => {
  const { villageId, productId } = req.validated.params;
  const item = await service.getAgriculturalProduct(villageId, productId);

  return res.json({ data: item });
};

const createAgriculturalProduct = async (req, res) => {
  const { villageId } = req.validated.params;
  const item = await service.createAgriculturalProduct(
    villageId,
    req.validated.body,
    req.user.id,
  );

  return res
    .location(`${req.baseUrl}/${item.id}`)
    .status(201)
    .json({ data: item });
};

const updateAgriculturalProduct = async (req, res) => {
  const { villageId, productId } = req.validated.params;
  const item = await service.updateAgriculturalProduct(
    villageId,
    productId,
    req.validated.body,
    req.user.id,
  );

  return res.json({ data: item });
};

const deleteAgriculturalProduct = async (req, res) => {
  const { villageId, productId } = req.validated.params;
  await service.deleteAgriculturalProduct(villageId, productId, req.user.id);

  return res.json({
    message: "Agricultural product deleted successfully",
    data: { id: productId },
  });
};

export {
  getAgriculturalProducts,
  getAgriculturalProduct,
  createAgriculturalProduct,
  updateAgriculturalProduct,
  deleteAgriculturalProduct,
};