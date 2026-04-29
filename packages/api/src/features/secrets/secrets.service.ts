import { AppError } from "../../errors/AppError.js";
import { encrypt, decrypt } from "../../lib/crypto.js";
import { prisma } from "../../lib/prisma.js";
import { writeAuditLog } from "../../middleware/auditLogger.js";

const masterKey = () => {
  const key = process.env["MASTER_ENCRYPTION_KEY"];
  if (!key) throw new Error("MASTER_ENCRYPTION_KEY environment variable is required");
  return key;
};

async function resolveTeamId(envId: string): Promise<string> {
  const env = await prisma.environment.findUnique({
    where: { id: envId },
    include: { project: { select: { teamId: true } } },
  });
  if (!env) throw AppError.notFound("Environment");
  return env.project.teamId;
}

export async function listSecrets(envId: string) {
  const env = await prisma.environment.findUnique({ where: { id: envId } });
  if (!env) throw AppError.notFound("Environment");

  const secrets = await prisma.secret.findMany({
    where: { environmentId: envId },
    orderBy: { key: "asc" },
  });

  return secrets.map((s) => ({
    id: s.id,
    key: s.key,
    value: decrypt(s.encryptedValue, s.iv, masterKey()),
    version: s.version,
    updatedBy: s.updatedBy,
    updatedAt: s.updatedAt,
    createdAt: s.createdAt,
  }));
}

export async function createSecret(
  envId: string,
  data: { key: string; value: string },
  userId: string,
  ip?: string,
) {
  const teamId = await resolveTeamId(envId);

  const existing = await prisma.secret.findUnique({
    where: { environmentId_key: { environmentId: envId, key: data.key } },
  });
  if (existing) throw AppError.conflict(`Secret '${data.key}' already exists in this environment`);

  const { encryptedValue, iv } = encrypt(data.value, masterKey());

  const secret = await prisma.secret.create({
    data: { environmentId: envId, key: data.key, encryptedValue, iv, updatedBy: userId },
  });

  await writeAuditLog(
    { teamId, userId, action: "SECRET_CREATED", resource: `secret:${secret.id}`, details: { key: data.key } },
    ip,
  );

  return { id: secret.id, key: secret.key, version: secret.version, updatedAt: secret.updatedAt };
}

export async function updateSecret(
  envId: string,
  secretId: string,
  value: string,
  userId: string,
  ip?: string,
) {
  const secret = await prisma.secret.findFirst({ where: { id: secretId, environmentId: envId } });
  if (!secret) throw AppError.notFound("Secret");

  const teamId = await resolveTeamId(envId);
  const { encryptedValue: newEncrypted, iv: newIv } = encrypt(value, masterKey());

  const updated = await prisma.$transaction(async (tx) => {
    await tx.secretVersion.create({
      data: {
        secretId: secret.id,
        encryptedValue: secret.encryptedValue,
        iv: secret.iv,
        version: secret.version,
        changedBy: userId,
      },
    });

    return tx.secret.update({
      where: { id: secretId },
      data: { encryptedValue: newEncrypted, iv: newIv, version: secret.version + 1, updatedBy: userId },
    });
  });

  await writeAuditLog(
    { teamId, userId, action: "SECRET_UPDATED", resource: `secret:${secretId}`, details: { key: secret.key } },
    ip,
  );

  return { id: updated.id, key: updated.key, version: updated.version, updatedAt: updated.updatedAt };
}

export async function deleteSecret(envId: string, secretId: string, userId: string, ip?: string) {
  const secret = await prisma.secret.findFirst({ where: { id: secretId, environmentId: envId } });
  if (!secret) throw AppError.notFound("Secret");

  const teamId = await resolveTeamId(envId);
  await prisma.secret.delete({ where: { id: secretId } });

  await writeAuditLog(
    { teamId, userId, action: "SECRET_DELETED", resource: `secret:${secretId}`, details: { key: secret.key } },
    ip,
  );
}

export async function bulkUpsertSecrets(
  envId: string,
  secrets: Array<{ key: string; value: string }>,
  userId: string,
  ip?: string,
) {
  const env = await prisma.environment.findUnique({ where: { id: envId } });
  if (!env) throw AppError.notFound("Environment");

  const teamId = await resolveTeamId(envId);
  let count = 0;

  for (const { key, value } of secrets) {
    const { encryptedValue, iv } = encrypt(value, masterKey());
    const existing = await prisma.secret.findUnique({
      where: { environmentId_key: { environmentId: envId, key } },
    });

    if (existing) {
      await prisma.$transaction(async (tx) => {
        await tx.secretVersion.create({
          data: {
            secretId: existing.id,
            encryptedValue: existing.encryptedValue,
            iv: existing.iv,
            version: existing.version,
            changedBy: userId,
          },
        });
        await tx.secret.update({
          where: { id: existing.id },
          data: { encryptedValue, iv, version: existing.version + 1, updatedBy: userId },
        });
      });
    } else {
      await prisma.secret.create({
        data: { environmentId: envId, key, encryptedValue, iv, updatedBy: userId },
      });
    }
    count++;
  }

  await writeAuditLog(
    { teamId, userId, action: "SECRET_CREATED", resource: `environment:${envId}`, details: { count } },
    ip,
  );

  return { count };
}

export async function getSecretVersions(envId: string, secretId: string) {
  const secret = await prisma.secret.findFirst({
    where: { id: secretId, environmentId: envId },
    include: {
      versions: {
        orderBy: { version: "desc" },
        include: { changedByUser: { select: { id: true, name: true, email: true } } },
      },
    },
  });
  if (!secret) throw AppError.notFound("Secret");

  return secret.versions.map((v) => ({
    version: v.version,
    changedAt: v.changedAt,
    changedBy: v.changedByUser,
  }));
}
