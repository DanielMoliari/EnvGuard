import type { NextFunction, Request, Response } from "express";
import {
  createProjectSchema,
  updateProjectSchema,
  projectParamsSchema,
  listProjectsSchema,
} from "./projects.validation.js";
import * as projectsService from "./projects.service.js";

export async function listProjects(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { params } = listProjectsSchema.parse({ params: req.params });
    const projects = await projectsService.listProjects(params.teamId);
    res.json({ projects });
  } catch (err) { next(err); }
}

export async function getProject(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { params } = projectParamsSchema.parse({ params: req.params });
    const project = await projectsService.getProject(params.teamId, params.projectId);
    res.json(project);
  } catch (err) { next(err); }
}

export async function createProject(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { body, params } = createProjectSchema.parse({ body: req.body, params: req.params });
    const project = await projectsService.createProject(params.teamId, body, req.user!.id, req.auditIp);
    res.status(201).json(project);
  } catch (err) { next(err); }
}

export async function updateProject(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { body, params } = updateProjectSchema.parse({ body: req.body, params: req.params });
    const project = await projectsService.updateProject(params.teamId, params.projectId, body, req.user!.id, req.auditIp);
    res.json(project);
  } catch (err) { next(err); }
}

export async function deleteProject(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { params } = projectParamsSchema.parse({ params: req.params });
    await projectsService.deleteProject(params.teamId, params.projectId, req.user!.id, req.auditIp);
    res.status(204).send();
  } catch (err) { next(err); }
}
