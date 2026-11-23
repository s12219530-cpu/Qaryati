
import { z } from "zod";

const geocodingQuerySchema = z.object({
  q: z.string().trim().min(2).max(100),
}).strict();

export { geocodingQuerySchema };
