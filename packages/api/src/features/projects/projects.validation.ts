import { z } from "zod";

const slugRegex = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const createProjectSchema = z.object({
  body: z.object({
    name: z.string().min(1).max(100),
    slug: z.string().min(1).max(60).regex(slugRegex, "Slug must be lowercase alphanumeric with hyphens"),
  }),
  params: z.object({ teamId: z.string().cuid() }),
});

export const updateProjectSchema = z.object({
  body: z.object({
    name: z.string().min(1).max(100).optional(),
    slug: z.string().min(1).max(60).regex(slugRegex).optional(),
  }),
  params: z.object({ teamId: z.string().cuid(), projectId: z.string().cuid() }),
});

export const projectParamsSchema = z.object({
  params: z.object({ teamId: z.string().cuid(), projectId: z.string().cuid() }),
});

export const listProjectsSchema = z.object({
  params: z.object({ teamId: z.string().cuid() }),
});
