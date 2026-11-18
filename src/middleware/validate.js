import { AppError } from "../utils/AppError.js";

/**
 * Validates `req[source]` against a Zod schema and stores the parsed result
 * on `req.validated[source]`. Express 5 makes `req.query` read-only, so
 * handlers read validated input from `req.validated` for every source.
 */
const validate = (schema, source = "body") => (req, res, next) => {
  const result = schema.safeParse(req[source] ?? {});

  if (!result.success) {
    return next(
      AppError.badRequest(`Invalid request ${source}`, result.error.issues)
    );
  }

  req.validated = { ...req.validated, [source]: result.data };
  next();
};

export { validate };
