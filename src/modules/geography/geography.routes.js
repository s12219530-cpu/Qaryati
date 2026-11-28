import { Router } from "express";
import { authenticate, authorize } from "../../middleware/auth.js";
import { validate } from "../../middleware/validate.js";
import { placeController, listNearbyCities, linkNearbyCity, unlinkNearbyCity } from "./geography.controller.js";
import {
  placeParams, villageParams, cityLinkParams, placeQuery, cityLinkQuery,
  createPlaceBody, createCityLinkBody,
} from "./geography.validation.js";

const edit = authorize("ADMIN", "EDITOR");
const admin = authorize("ADMIN");

const createCatalogRouter = (model, entityType) => {
  const router = Router();
  const controller = placeController({ model, entityType });
  router.get("/", validate(placeQuery, "query"), controller.list);
  router.get("/:id", validate(placeParams, "params"), controller.get);
  router.post("/", authenticate, edit, validate(createPlaceBody), controller.create);
  return router;
};

const municipalities = createCatalogRouter("municipality", "Municipality");
const cities = createCatalogRouter("city", "City");

const nearbyCities = Router({ mergeParams: true });
const villageId = validate(villageParams, "params");
nearbyCities.get("/", villageId, validate(cityLinkQuery, "query"), listNearbyCities);
nearbyCities.post("/", authenticate, edit, villageId, validate(createCityLinkBody), linkNearbyCity);
nearbyCities.delete("/:cityId", authenticate, admin, validate(cityLinkParams, "params"), unlinkNearbyCity);

export { municipalities, cities, nearbyCities };
