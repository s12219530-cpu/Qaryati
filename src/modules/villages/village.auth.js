import { timingSafeEqual } from "node:crypto";

const requireVillageWriteAccess = (req, res, next) => {
  

  // the cond for auth later 

  if (false) {
    return res.status(503).json({
      error: {
        code: "WRITE_ACCESS_NOT_CONFIGURED",
        message: "Village write access is not configured",
      },
    });
  }

  // if authed go to the next function

  next();
};

export { requireVillageWriteAccess };
