import { AppError } from "../../errors/AppError.js";
import { prisma } from "../../lib/prisma.js";
import { writeAuditLog } from "../../middleware/auditLogger.js";
import type { TeamRole } from "../../generated/prisma/index.js";

export async function createTeam(data: { name: string; slug: string }, userId: string) {
  const existing = await prisma.team.findUnique({ where: { slug: data.slug } });
  if (existing) throw AppError.conflict("A team with this slug already exists");

  return prisma.$transaction(async (tx) => {
    const team = await tx.team.create({ data });
    await tx.teamMember.create({ data: { teamId: team.id, userId, role: "ADMIN" } });
    return team;
  });
}

export async function getTeam(teamId: string) {
  const team = await prisma.team.findUnique({
    where: { id: teamId },
    include: {
      members: {
        include: { user: { select: { id: true, email: true, name: true } } },
        orderBy: { joinedAt: "asc" },
      },
    },
  });
  if (!team) throw AppError.notFound("Team");
  return team;
}

export async function inviteMember(
  teamId: string,
  data: { email: string; role: TeamRole },
  actorId: string,
  ip?: string,
) {
  const user = await prisma.user.findUnique({ where: { email: data.email } });
  if (!user) throw AppError.notFound("User with that email");

  const existing = await prisma.teamMember.findUnique({
    where: { userId_teamId: { userId: user.id, teamId } },
  });
  if (existing) throw AppError.conflict("User is already a member of this team");

  const member = await prisma.teamMember.create({
    data: { userId: user.id, teamId, role: data.role },
  });

  await writeAuditLog(
    { teamId, userId: actorId, action: "MEMBER_INVITED", resource: `user:${user.id}`, details: { email: data.email, role: data.role } },
    ip,
  );

  return member;
}

export async function updateMemberRole(
  teamId: string,
  targetUserId: string,
  role: TeamRole,
  actorId: string,
  ip?: string,
) {
  const member = await prisma.teamMember.findUnique({
    where: { userId_teamId: { userId: targetUserId, teamId } },
  });
  if (!member) throw AppError.notFound("Team member");

  const updated = await prisma.teamMember.update({
    where: { userId_teamId: { userId: targetUserId, teamId } },
    data: { role },
  });

  await writeAuditLog(
    { teamId, userId: actorId, action: "MEMBER_ROLE_CHANGED", resource: `user:${targetUserId}`, details: { newRole: role } },
    ip,
  );

  return updated;
}

export async function removeMember(teamId: string, targetUserId: string, actorId: string, ip?: string) {
  const member = await prisma.teamMember.findUnique({
    where: { userId_teamId: { userId: targetUserId, teamId } },
  });
  if (!member) throw AppError.notFound("Team member");

  await prisma.teamMember.delete({ where: { userId_teamId: { userId: targetUserId, teamId } } });

  await writeAuditLog(
    { teamId, userId: actorId, action: "MEMBER_REMOVED", resource: `user:${targetUserId}` },
    ip,
  );
}
