import { readConfig } from "./config.js";

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code?: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function request<T>(
  method: string,
  path: string,
  body?: unknown,
  requiresAuth = true,
): Promise<T> {
  const cfg = readConfig();
  const url = `${cfg.apiUrl}/api${path}`;

  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (requiresAuth && cfg.token) {
    headers["Authorization"] = `Bearer ${cfg.token}`;
  }

  const res = await fetch(url, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (!res.ok) {
    let code: string | undefined;
    let message = `HTTP ${res.status}`;
    try {
      const data = (await res.json()) as { error?: { message?: string; code?: string } };
      message = data.error?.message ?? message;
      code = data.error?.code;
    } catch {
      // ignore JSON parse error
    }
    throw new ApiError(message, res.status, code);
  }

  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export const api = {
  get: <T>(path: string) => request<T>("GET", path),
  post: <T>(path: string, body?: unknown, auth = true) => request<T>("POST", path, body, auth),
  put: <T>(path: string, body?: unknown) => request<T>("PUT", path, body),
  patch: <T>(path: string, body?: unknown) => request<T>("PATCH", path, body),
  delete: <T>(path: string) => request<T>("DELETE", path),
};

export function handleApiError(err: unknown): never {
  if (err instanceof ApiError) {
    if (err.status === 401) {
      throw new Error("Not authenticated. Run `envguard login` first.");
    }
    if (err.status === 403) {
      throw new Error("Permission denied. You don't have access to this resource.");
    }
    if (err.status === 404) {
      throw new Error("Resource not found.");
    }
    if (err.status === 429) {
      throw new Error("Rate limited. Please wait a moment and try again.");
    }
    throw new Error(err.message);
  }
  if (err instanceof TypeError && err.message.includes("fetch")) {
    throw new Error("Cannot connect to EnvGuard server. Is it running?");
  }
  throw err;
}
