import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import * as authRepository from "./auth.repository.js";
import { jwtConfig, passwordConfig } from "../../config/env.js";
import { AppError } from "../../utils/AppError.js";
import { translateDbError } from "../../utils/dbErrors.js";

// Compared against when the email is unknown so that login takes the same
// time whether or not the account exists (prevents user enumeration).
const DUMMY_PASSWORD_HASH = bcrypt.hashSync("qaryati-timing-guard", 10);

const invalidCredentials = () =>
  AppError.unauthorized("Invalid email or password");

const toPublicUser = ({ id, name, email, role }) => ({ id, name, email, role });

const issueAccessToken = (user) => ({
  accessToken: jwt.sign({ role: user.role }, jwtConfig.secret, {
    algorithm: jwtConfig.algorithm,
    expiresIn: jwtConfig.expiresIn,
    issuer: jwtConfig.issuer,
    subject: String(user.id),
  }),
  tokenType: "Bearer",
  expiresIn: jwtConfig.expiresIn,
});

const buildSession = (user) => ({
  user: toPublicUser(user),
  ...issueAccessToken(user),
});

const register = async ({ name, email, password }) => {
  const passwordHash = await bcrypt.hash(password, passwordConfig.saltRounds);

  try {
    const user = await authRepository.create({ name, email, passwordHash });
    return buildSession(user);
  } catch (error) {
    throw translateDbError(error, {
      duplicate: () =>
        AppError.conflict("EMAIL_TAKEN", "An account with this email already exists"),
    });
  }
};

const login = async ({ email, password }) => {
  const user = await authRepository.findByEmailWithPassword(email);

  const passwordMatches = await bcrypt.compare(
    password,
    user?.passwordHash ?? DUMMY_PASSWORD_HASH
  );

  if (!user || !passwordMatches || !user.isActive) {
    throw invalidCredentials();
  }

  return buildSession(user);
};

/**
 * Verifies a bearer token and loads the user it belongs to. The user is
 * re-read on every request so deactivated accounts and role changes take
 * effect immediately instead of when the token expires.
 */
const authenticateToken = async (token) => {
  let payload;

  try {
    payload = jwt.verify(token, jwtConfig.secret, {
      algorithms: [jwtConfig.algorithm],
      issuer: jwtConfig.issuer,
    });
  } catch {
    throw AppError.unauthorized("Invalid or expired token");
  }

  const userId = Number(payload.sub);
  const user = Number.isSafeInteger(userId)
    ? await authRepository.findById(userId)
    : null;

  if (!user?.isActive) {
    throw AppError.unauthorized("Invalid or expired token");
  }

  return { id: user.id, role: user.role };
};

const getProfile = async (userId) => {
  const user = await authRepository.findById(userId);

  if (!user) throw AppError.notFound("User not found");

  return toPublicUser(user);
};

export { register, login, authenticateToken, getProfile };