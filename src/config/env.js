import "dotenv/config";

const MIN_JWT_SECRET_LENGTH = 32;

const jwtSecret = process.env.JWT_SECRET;

if (!jwtSecret || jwtSecret.length < MIN_JWT_SECRET_LENGTH) {
  throw new Error(
    `JWT_SECRET must be set and at least ${MIN_JWT_SECRET_LENGTH} characters long`
  );
}

const jwtConfig = Object.freeze({
  secret: jwtSecret,
  expiresIn: process.env.JWT_EXPIRES_IN ?? "1h",
  algorithm: "HS256",
  issuer: "qaryati-api",
});

const passwordConfig = Object.freeze({
  saltRounds: Number(process.env.BCRYPT_SALT_ROUNDS ?? 12),
});

export { jwtConfig, passwordConfig };
