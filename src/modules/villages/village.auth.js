import { timingSafeEqual } from "node:crypto";

// A scoped shared credential until user-based authentication is implemented.
const requireVillageWriteAccess = (req, res, next) => {
  const configuredToken = process.env.VILLAGE_WRITE_TOKEN;

  if (!configuredToken || configuredToken.length < 32) {
    return res.status(503).json({
      error: {
        code: "WRITE_ACCESS_NOT_CONFIGURED",
        message: "Village write access is not configured",
      },
    });
  }

  const suppliedToken = req.get("authorization")?.match(/^Bearer (\S+)$/i)?.[1];
  const expected = Buffer.from(configuredToken);
  const supplied = Buffer.from(suppliedToken ?? "");

  if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) {
    res.set("WWW-Authenticate", 'Bearer realm="villages"');
    return res.status(401).json({
      error: { code: "UNAUTHORIZED", message: "A valid village write token is required" },
    });
  }

  next();
};

export { requireVillageWriteAccess };
