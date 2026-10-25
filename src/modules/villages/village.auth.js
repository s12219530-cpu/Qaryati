
import { authenticate, authorize } from "../../middleware/auth.js";

const requireVillageWriteAccess = [
  authenticate,
  authorize("ADMIN", "EDITOR")
];

const requireVillageDeleteAccess = [
  authenticate,
  authorize("ADMIN")
];

export {
  requireVillageWriteAccess,
  requireVillageDeleteAccess
};
