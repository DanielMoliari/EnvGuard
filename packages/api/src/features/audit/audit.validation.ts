import { z } from "zod";

export const auditLogQuerySchema = z.object({
  params: z.object({ teamId: z.string().cuid() }),
  query: z.object({
    userId: z.string().cuid().optional(),
    action: z
      .enum([
        "SECRET_CREATED", "SECRET_UPDATED", "SECRET_DELETED", "SECRET_ACCESSED",
        "ENVIRONMENT_CREATED", "ENVIRONMENT_DELETED", "PROJECT_CREATED", "PROJECT_DELETED",
        "MEMBER_INVITED", "MEMBER_REMOVED", "MEMBER_ROLE_CHANGED",
        "TOKEN_CREATED", "TOKEN_REVOKED",
        "SHARE_LINK_CREATED", "SHARE_LINK_ACCESSED",
        "USER_LOGIN", "USER_LOGOUT",
      ])
      .optional(),
    from: z.string().datetime().optional(),
    to: z.string().datetime().optional(),
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().min(1).max(100).default(50),
  }),
});
