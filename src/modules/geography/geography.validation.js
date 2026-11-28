import { z } from "zod";
import {
  MAX_DATABASE_ID,
  paginationQueryFields,
  positiveIntegerString,
} from "../../utils/pagination.js";

const databaseId = z.number().int().positive().max(MAX_DATABASE_ID);
const placeName = z.string().trim().min(1).max(200);

const placeParams = z.object({ id: positiveIntegerString() });
const villageParams = z.object({ villageId: positiveIntegerString() });
const cityLinkParams = villageParams.extend({ cityId: positiveIntegerString() });

const placeQuery = z.object({
  governorateId: positiveIntegerString().optional(),
  search: z.string().trim().min(1).max(200).optional(),
  ...paginationQueryFields,
}).strict();

const cityLinkQuery = z.object(paginationQueryFields).strict();

const createPlaceBody = z.object({
  arabicName: placeName,
  englishName: placeName.nullable().optional(),
  governorateId: databaseId,
}).strict();

const createCityLinkBody = z.object({
  cityId: databaseId,
  note: z.string().trim().min(1).max(500).nullable().optional(),
}).strict();

export {
  placeParams, villageParams, cityLinkParams, placeQuery, cityLinkQuery,
  createPlaceBody, createCityLinkBody,
};
