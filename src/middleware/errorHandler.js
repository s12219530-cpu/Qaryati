import { AppError } from "../utils/AppError.js";
import { logUnexpectedError } from "./requestContext.js";

const sendError = (res, status, code, message, details) =>
  res.status(status).json({
    error: { code, message, ...(details && { details }) },
  });

const notFoundHandler = (req, res) =>
  sendError(res, 404, "ROUTE_NOT_FOUND", `Cannot ${req.method} ${req.path}`);

// Express recognises error handlers by their four parameters.
// eslint-disable-next-line no-unused-vars
const errorHandler = (error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error instanceof AppError) {
    return sendError(res, error.status, error.code, error.message, error.details);
  }

  if (error.type === "entity.parse.failed") {
    return sendError(res, 400, "INVALID_JSON", "Request body is not valid JSON");
  }

  if (error.type === "entity.too.large") {
    return sendError(res, 413, "PAYLOAD_TOO_LARGE", "Request body is too large");
  }

  logUnexpectedError(res, error);
  return sendError(res, 500, "INTERNAL_SERVER_ERROR", "Internal server error");
};

export { notFoundHandler, errorHandler };
