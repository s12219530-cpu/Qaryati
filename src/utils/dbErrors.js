import { AppError } from "./AppError.js";

/**
 * The only module that knows the ORM's error codes. Services describe what a
 * database failure means for their resource (for example "Landmark not
 * found"); this module recognises which failure occurred. Replacing Prisma or
 * upgrading it changes this file, not every service.
 */
const PRISMA_ERROR = Object.freeze({
  UNIQUE_VIOLATION: "P2002",
  FOREIGN_KEY_VIOLATION: "P2003",
  RECORD_NOT_FOUND: "P2025",
});

const foreignKeyConflict = () =>
  AppError.conflict(
    "FOREIGN_KEY_CONFLICT",
    "A related record changed or no longer exists",
  );

/**
 * Converts a known database failure into an AppError and returns any other
 * error unchanged, so callers can always `throw translateDbError(error, ...)`.
 *
 * @param error      the error thrown by a repository or transaction
 * @param duplicate  () => AppError for a unique-constraint violation
 * @param notFound   () => AppError when the record to change does not exist
 * @param foreignKey () => AppError for a foreign-key violation
 *                   (defaults to 409 FOREIGN_KEY_CONFLICT)
 */
const translateDbError = (
  error,
  { duplicate, notFound, foreignKey = foreignKeyConflict } = {},
) => {
  const handlers = {
    [PRISMA_ERROR.UNIQUE_VIOLATION]: duplicate,
    [PRISMA_ERROR.FOREIGN_KEY_VIOLATION]: foreignKey,
    [PRISMA_ERROR.RECORD_NOT_FOUND]: notFound,
  };

  const handler = handlers[error?.code];
  return handler ? handler() : error;
};

export { translateDbError };