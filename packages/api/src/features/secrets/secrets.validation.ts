import { z } from "zod";

export const listSecretsSchema = z.object({
  params: z.object({ envId: z.string().cuid() }),
});

export const createSecretSchema = z.object({
  body: z.object({
    key: z.string().min(1).max(200).regex(/^[A-Z][A-Z0-9_]*$/, "Key must be uppercase with underscores"),
    value: z.string().max(65536),
  }),
  params: z.object({ envId: z.string().cuid() }),
});

export const updateSecretSchema = z.object({
  body: z.object({ value: z.string().max(65536) }),
  params: z.object({ envId: z.string().cuid(), secretId: z.string().cuid() }),
});

export const secretParamsSchema = z.object({
  params: z.object({ envId: z.string().cuid(), secretId: z.string().cuid() }),
});

export const bulkImportSchema = z.object({
  params: z.object({ envId: z.string().cuid() }),
  body: z.object({
    secrets: z
      .array(
        z.object({
          key: z.string().min(1).max(200).regex(/^[A-Z][A-Z0-9_]*$/, "Key must be uppercase with underscores"),
          value: z.string().max(65536),
        }),
      )
      .min(1)
      .max(500),
  }),
});
