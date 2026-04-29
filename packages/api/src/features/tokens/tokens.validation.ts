import { z } from "zod";

export const createTokenSchema = z.object({
  body: z.object({
    name: z.string().min(1).max(100),
    expiresIn: z.number().int().positive().optional(),
  }),
});
