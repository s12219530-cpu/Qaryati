import * as service from "./geography.service.js";

const placeController = (catalog) => ({
  list: async (req, res) => res.json(await service.listPlaces(catalog.model, req.validated.query)),
  get: async (req, res) => {
    const data = await service.getPlace(catalog, req.validated.params.id);
    return res.json({ data });
  },
  create: async (req, res) => {
    const data = await service.createPlace(catalog, req.validated.body, req.user.id);
    return res.location(req.baseUrl + "/" + data.id).status(201).json({ data });
  },
});

const listNearbyCities = async (req, res) => {
  const result = await service.listCityLinks(req.validated.params.villageId, req.validated.query);
  return res.json(result);
};

const linkNearbyCity = async (req, res) => {
  const data = await service.addCityLink(
    req.validated.params.villageId, req.validated.body, req.user.id,
  );
  return res.status(201).json({ data });
};

const unlinkNearbyCity = async (req, res) => {
  const { villageId, cityId } = req.validated.params;
  const id = await service.deleteCityLink(villageId, cityId, req.user.id);
  return res.json({ message: "Nearby-city link removed", data: { id } });
};

export { placeController, listNearbyCities, linkNearbyCity, unlinkNearbyCity };
