import { z } from "zod";

export const createTeamSchema = z.object({
  body: z.object({
    name: z.string().min(2).max(100),
    slug: z.string().min(2).max(60).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  }),
});

export const inviteMemberSchema = z.object({
  body: z.object({
    email: z.string().email(),
    role: z.enum(["ADMIN", "EDITOR", "VIEWER"]),
  }),
  params: z.object({ teamId: z.string().cuid() }),
});

export const updateMemberSchema = z.object({
  body: z.object({ role: z.enum(["ADMIN", "EDITOR", "VIEWER"]) }),
  params: z.object({ teamId: z.string().cuid(), userId: z.string().cuid() }),
});
