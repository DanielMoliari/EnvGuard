import { z } from "zod";

export const createShareLinkSchema = z.object({
  body: z.object({
    environmentId: z.string().cuid(),
    expiresIn: z.number().int().positive().default(86400),
    pin: z
      .string()
      .regex(/^\d{4,8}$/, "PIN must be 4–8 digits")
      .optional(),
    maxAccesses: z.number().int().positive().optional(),
  }),
});

export const accessShareLinkSchema = z.object({
  params: z.object({ token: z.string().min(1) }),
  body: z.object({ pin: z.string().optional() }),
});

export const revokeLinkSchema = z.object({
  params: z.object({ linkId: z.string().cuid() }),
});
