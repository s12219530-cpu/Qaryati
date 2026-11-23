// JavaScript source code

import * as geocodingService from "./geocoding.service.js";

const searchLocation = async (req, res) => {
  const result = await geocodingService.searchLocation(
    req.validated.query.q
  );

  return res.status(200).json({
    data: result,
  });
};

export { searchLocation };
