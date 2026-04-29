import { AppError } from "../../errors/AppError.js";
import { prisma } from "../../lib/prisma.js";
import { writeAuditLog } from "../../middleware/auditLogger.js";

const DEFAULT_ENVIRONMENTS = ["development", "staging", "production"] as const;

export async function listProjects(teamId: string) {
  const projects = await prisma.project.findMany({
    where: { teamId },
    include: { _count: { select: { environments: true } } },
    orderBy: { createdAt: "desc" },
  });

  return projects.map((p) => ({
    id: p.id,
    name: p.name,
    slug: p.slug,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
    environmentCount: p._count.environments,
  }));
}

export async function getProject(teamId: string, projectId: string) {
  const project = await prisma.project.findFirst({
    where: { id: projectId, teamId },
    include: {
      environments: {
        orderBy: { order: "asc" },
        include: { _count: { select: { secrets: true } } },
      },
    },
  });

  if (!project) throw AppError.notFound("Project");

  return {
    ...project,
    environments: project.environments.map((e) => ({
      id: e.id,
      name: e.name,
      order: e.order,
      createdAt: e.createdAt,
      secretCount: e._count.secrets,
    })),
  };
}

export async function createProject(
  teamId: string,
  data: { name: string; slug: string },
  userId: string,
  ip?: string,
) {
  const existing = await prisma.project.findFirst({ where: { teamId, slug: data.slug } });
  if (existing) throw AppError.conflict("A project with this slug already exists in this team");

  const project = await prisma.$transaction(async (tx) => {
    const p = await tx.project.create({ data: { teamId, name: data.name, slug: data.slug } });
    await tx.environment.createMany({
      data: DEFAULT_ENVIRONMENTS.map((name, order) => ({ projectId: p.id, name, order })),
    });
    return p;
  });

  await writeAuditLog(
    { teamId, userId, action: "PROJECT_CREATED", resource: `project:${project.id}`, details: { name: data.name } },
    ip,
  );

  return getProject(teamId, project.id);
}

export async function updateProject(
  teamId: string,
  projectId: string,
  data: { name?: string; slug?: string },
  _userId: string,
  _ip?: string,
) {
  const project = await prisma.project.findFirst({ where: { id: projectId, teamId } });
  if (!project) throw AppError.notFound("Project");

  if (data.slug && data.slug !== project.slug) {
    const conflict = await prisma.project.findFirst({ where: { teamId, slug: data.slug } });
    if (conflict) throw AppError.conflict("A project with this slug already exists");
  }

  const updated = await prisma.project.update({
    where: { id: projectId },
    data,
  });

  return updated;
}

export async function getProjectById(projectId: string) {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    include: {
      environments: {
        orderBy: { order: "asc" },
        include: { _count: { select: { secrets: true } } },
      },
    },
  });
  if (!project) throw AppError.notFound("Project");
  return {
    ...project,
    environments: project.environments.map((e) => ({
      id: e.id,
      name: e.name,
      order: e.order,
      createdAt: e.createdAt,
      secretCount: e._count.secrets,
    })),
  };
}

export async function deleteProject(teamId: string, projectId: string, userId: string, ip?: string) {
  const project = await prisma.project.findFirst({ where: { id: projectId, teamId } });
  if (!project) throw AppError.notFound("Project");

  await prisma.project.delete({ where: { id: projectId } });

  await writeAuditLog(
    { teamId, userId, action: "PROJECT_DELETED", resource: `project:${projectId}`, details: { name: project.name } },
    ip,
  );
}
