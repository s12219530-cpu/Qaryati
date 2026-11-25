import { findPage, findById } from "./governorate.repository.js";
import { AppError } from "../../utils/AppError.js";
import { buildPaginationMeta } from "../../utils/pagination.js";

const listGovernorates = async (query) => {
  const { governorates, total } = await findPage(query);

  return {
    governorates,
    pagination: buildPaginationMeta(total, query),
  };
};

const getGovernorate = async (governorateId) => {
  const governorate = await findById(governorateId);

  if (!governorate) {
    throw AppError.notFound("Governorate not found");
  }

  return governorate;
};

export { listGovernorates, getGovernorate };