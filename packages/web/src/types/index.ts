export type TeamRole = "ADMIN" | "EDITOR" | "VIEWER";

export type AuditAction =
  | "SECRET_CREATED"
  | "SECRET_UPDATED"
  | "SECRET_DELETED"
  | "SECRET_ACCESSED"
  | "ENVIRONMENT_CREATED"
  | "ENVIRONMENT_DELETED"
  | "PROJECT_CREATED"
  | "PROJECT_DELETED"
  | "MEMBER_INVITED"
  | "MEMBER_REMOVED"
  | "MEMBER_ROLE_CHANGED"
  | "TOKEN_CREATED"
  | "TOKEN_REVOKED"
  | "SHARE_LINK_CREATED"
  | "SHARE_LINK_ACCESSED"
  | "USER_LOGIN"
  | "USER_LOGOUT";

export interface User {
  id: string;
  email: string;
  name: string;
  createdAt: string;
}

export interface Team {
  id: string;
  name: string;
  slug: string;
  createdAt: string;
}

export interface TeamMember {
  userId: string;
  teamId: string;
  role: TeamRole;
  joinedAt: string;
  user: User;
}

export interface Project {
  id: string;
  teamId: string;
  name: string;
  slug: string;
  createdAt: string;
  updatedAt: string;
  _count?: { environments: number };
}

export interface Environment {
  id: string;
  projectId: string;
  name: string;
  order: number;
  createdAt: string;
  _count?: { secrets: number };
}

export interface Secret {
  id: string;
  environmentId: string;
  key: string;
  value?: string;
  version: number;
  updatedAt: string;
  createdAt: string;
}

export interface SecretVersion {
  id: string;
  secretId: string;
  version: number;
  changedAt: string;
  changedBy: string;
  changedByUser?: User;
}

export interface AuditLog {
  id: string;
  teamId: string;
  userId: string;
  action: AuditAction;
  resource: string;
  details?: Record<string, unknown>;
  ip?: string;
  createdAt: string;
  user?: User;
}

export interface PersonalAccessToken {
  id: string;
  userId: string;
  name: string;
  lastUsedAt?: string;
  expiresAt?: string;
  createdAt: string;
  revokedAt?: string;
}

export interface ShareLink {
  id: string;
  environmentId: string;
  token: string;
  expiresAt?: string;
  accessCount: number;
  maxAccesses?: number;
  createdAt: string;
  revokedAt?: string;
  hasPin: boolean;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
}

export interface ApiError {
  code: string;
  message: string;
  details?: unknown;
}
