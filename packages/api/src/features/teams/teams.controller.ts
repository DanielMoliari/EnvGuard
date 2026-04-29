import type { NextFunction, Request, Response } from "express";
import { createTeamSchema, inviteMemberSchema, updateMemberSchema } from "./teams.validation.js";
import * as teamsService from "./teams.service.js";
import { z } from "zod";

export async function createTeam(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { body } = createTeamSchema.parse({ body: req.body });
    const team = await teamsService.createTeam(body, req.user!.id);
    res.status(201).json(team);
  } catch (err) { next(err); }
}

export async function getTeam(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const teamId = z.string().cuid().parse(req.params["teamId"]);
    const team = await teamsService.getTeam(teamId);
    res.json(team);
  } catch (err) { next(err); }
}

export async function inviteMember(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { body, params } = inviteMemberSchema.parse({ body: req.body, params: req.params });
    const member = await teamsService.inviteMember(params.teamId, body, req.user!.id, req.auditIp);
    res.status(201).json(member);
  } catch (err) { next(err); }
}

export async function updateMemberRole(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { body, params } = updateMemberSchema.parse({ body: req.body, params: req.params });
    const member = await teamsService.updateMemberRole(params.teamId, params.userId, body.role, req.user!.id, req.auditIp);
    res.json(member);
  } catch (err) { next(err); }
}

export async function removeMember(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const params = z.object({ teamId: z.string().cuid(), userId: z.string().cuid() }).parse(req.params);
    await teamsService.removeMember(params.teamId, params.userId, req.user!.id, req.auditIp);
    res.status(204).send();
  } catch (err) { next(err); }
}

export async function getTeamMembers(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const teamId = z.string().cuid().parse(req.params["teamId"]);
    const team = await teamsService.getTeam(teamId);
    res.json(team.members);
  } catch (err) { next(err); }
}
