import type { Permission, Role } from "./types";

export const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  ADMIN: [
    "workflow:read",
    "workflow:trigger",
    "workflow:manage",
    "job:read",
    "rbac:read",
  ],
  MANAGER: [
    "workflow:read",
    "workflow:trigger",
    "job:read",
    "rbac:read",
  ],
  MEMBER: [
    "workflow:read",
    "job:read",
    "rbac:read",
  ],
} as const;

export const PERMISSION_DESCRIPTIONS: Record<Permission, string> = {
  "workflow:read": "View tenant-scoped operational workflows and execution latency",
  "workflow:trigger": "Enqueue asynchronous background workflow jobs for active tenant",
  "workflow:manage": "Create, update, and govern workflow schedules and policies",
  "job:read": "Inspect background worker queue execution logs and statuses",
  "rbac:read": "Inspect organization role assignments and permission matrix",
};

export function hasPermission(role: Role, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}

export function assertPermission(role: Role, permission: Permission): void {
  if (!hasPermission(role, permission)) {
    const error = new Error(`Forbidden: role ${role} lacks permission ${permission}`);
    (error as Error & { statusCode?: number }).statusCode = 403;
    throw error;
  }
}