import { AppError } from "../../errors/AppError.js";
import { prisma } from "../../lib/prisma.js";
import { writeAuditLog } from "../../middleware/auditLogger.js";

async function resolveTeamId(projectId: string): Promise<string> {
  const project = await prisma.project.findUnique({ where: { id: projectId }, select: { teamId: true } });
  if (!project) throw AppError.notFound("Project");
  return project.teamId;
}

export async function createEnvironment(
  projectId: string,
  data: { name: string; order?: number },
  userId: string,
  ip?: string,
) {
  const teamId = await resolveTeamId(projectId);
  const existing = await prisma.environment.findFirst({ where: { projectId, name: data.name } });
  if (existing) throw AppError.conflict("An environment with this name already exists");

  const maxOrder = await prisma.environment.aggregate({ where: { projectId }, _max: { order: true } });
  const order = data.order ?? (maxOrder._max.order ?? 0) + 1;

  const env = await prisma.environment.create({ data: { projectId, name: data.name, order } });

  await writeAuditLog(
    { teamId, userId, action: "ENVIRONMENT_CREATED", resource: `environment:${env.id}`, details: { name: data.name } },
    ip,
  );

  return env;
}

export async function updateEnvironment(
  projectId: string,
  envId: string,
  data: { name?: string; order?: number },
  _userId: string,
  _ip?: string,
) {
  const env = await prisma.environment.findFirst({ where: { id: envId, projectId } });
  if (!env) throw AppError.notFound("Environment");

  if (data.name && data.name !== env.name) {
    const conflict = await prisma.environment.findFirst({ where: { projectId, name: data.name } });
    if (conflict) throw AppError.conflict("An environment with this name already exists");
  }

  return prisma.environment.update({ where: { id: envId }, data });
}

export async function deleteEnvironment(
  projectId: string,
  envId: string,
  userId: string,
  ip?: string,
) {
  const env = await prisma.environment.findFirst({ where: { id: envId, projectId } });
  if (!env) throw AppError.notFound("Environment");

  const teamId = await resolveTeamId(projectId);
  await prisma.environment.delete({ where: { id: envId } });

  await writeAuditLog(
    { teamId, userId, action: "ENVIRONMENT_DELETED", resource: `environment:${envId}`, details: { name: env.name } },
    ip,
  );
}
