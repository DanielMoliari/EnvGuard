import { z } from "zod";

export const createEnvironmentSchema = z.object({
  body: z.object({
    name: z.string().min(1).max(50),
    order: z.number().int().min(0).optional(),
  }),
  params: z.object({ projectId: z.string().cuid() }),
});

export const updateEnvironmentSchema = z.object({
  body: z.object({
    name: z.string().min(1).max(50).optional(),
    order: z.number().int().min(0).optional(),
  }),
  params: z.object({ projectId: z.string().cuid(), envId: z.string().cuid() }),
});

export const envParamsSchema = z.object({
  params: z.object({ projectId: z.string().cuid(), envId: z.string().cuid() }),
});
