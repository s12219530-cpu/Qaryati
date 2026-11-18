import { z } from "zod";

const email = z.string().trim().toLowerCase().pipe(z.email().max(254));

// bcrypt only uses the first 72 bytes of a password.
const MAX_PASSWORD_LENGTH = 72;

const registerSchema = z.object({
  name: z.string().trim().min(1).max(100),
  email,
  password: z.string().min(8).max(MAX_PASSWORD_LENGTH),
}).strict();

const loginSchema = z.object({
  email,
  password: z.string().min(1).max(MAX_PASSWORD_LENGTH),
}).strict();

export { registerSchema, loginSchema };
