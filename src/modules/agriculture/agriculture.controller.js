import * as agricultureService from "./agriculture.service.js";
import { logUnexpectedError } from "../../middleware/requestContext.js";

const handleError = (res, error) => {
  if (!error.status) {
    logUnexpectedError(res, error);
  }

  return res.status(error.status || 500).json({
    error: {
      code: error.status ? error.code : "INTERNAL_SERVER_ERROR",
      message: error.status
        ? error.message
        : "Internal server error",
    },
  });
};

const getAgriculturalProducts = async (req, res) => {
  try {
    const villageId = Number(req.params.villageId);

    const products = await agricultureService.getAgriculturalProducts(
      villageId
    );

    return res.status(200).json({ data: products });
  } catch (error) {
    return handleError(res, error);
  }
};

const getAgriculturalProduct = async (req, res) => {
  try {
    const villageId = Number(req.params.villageId);
    const productId = Number(req.params.productId);

    const product = await agricultureService.getAgriculturalProduct(
      villageId,
      productId
    );

    return res.status(200).json({ data: product });
  } catch (error) {
    return handleError(res, error);
  }
};

const createAgriculturalProduct = async (req, res) => {
  try {
    const villageId = Number(req.params.villageId);

    const product = await agricultureService.createAgriculturalProduct(
      villageId,
      req.body,
      req.user.id
    );

    return res
      .location(
        `/api/v1/villages/${villageId}/agriculture/${product.id}`
      )
      .status(201)
      .json({ data: product });
  } catch (error) {
    return handleError(res, error);
  }
};

const updateAgriculturalProduct = async (req, res) => {
  try {
    const villageId = Number(req.params.villageId);
    const productId = Number(req.params.productId);

    const product = await agricultureService.updateAgriculturalProduct(
      villageId,
      productId,
      req.body,
      req.user.id
    );

    return res.status(200).json({ data: product });
  } catch (error) {
    return handleError(res, error);
  }
};

const deleteAgriculturalProduct = async (req, res) => {
  try {
    const villageId = Number(req.params.villageId);
    const productId = Number(req.params.productId);

    await agricultureService.deleteAgriculturalProduct(
      villageId,
      productId,
      req.user.id
    );

    return res.status(200).json({
      message: "Agricultural product deleted successfully",
      data: { id: productId },
    });
  } catch (error) {
    return handleError(res, error);
  }
};

export {
  getAgriculturalProducts,
  getAgriculturalProduct,
  createAgriculturalProduct,
  updateAgriculturalProduct,
  deleteAgriculturalProduct,
};
