/**
 * An expected, client-facing error. The global error handler turns it into
 * the standard `{ error: { code, message, details? } }` response.
 */
class AppError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.name = "AppError";
    this.status = status;
    this.code = code;
    this.details = details;
  }

  static badRequest(message, details) {
    return new AppError(400, "VALIDATION_ERROR", message, details);
  }

  static unauthorized(message = "Authentication required") {
    return new AppError(401, "UNAUTHORIZED", message);
  }

  static forbidden(message = "You do not have permission to perform this action") {
    return new AppError(403, "FORBIDDEN", message);
  }

  static notFound(message) {
    return new AppError(404, "NOT_FOUND", message);
  }

  static conflict(code, message) {
    return new AppError(409, code, message);
  }
}

export { AppError };
