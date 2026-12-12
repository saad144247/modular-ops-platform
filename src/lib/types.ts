export type Role = "ADMIN" | "MANAGER" | "MEMBER";

export type Permission =
  | "workflow:read"
  | "workflow:trigger"
  | "workflow:manage"
  | "job:read"
  | "rbac:read";

export type WorkflowStatus = "IDLE" | "QUEUED" | "RUNNING" | "COMPLETED" | "FAILED";
export type JobStatus = "QUEUED" | "RUNNING" | "COMPLETED" | "FAILED";

export interface OrganizationRecord {
  id: string;
  name: string;
  slug: string;
  region: string;
  role: Role;
}

export interface WorkflowRecord {
  id: string;
  tenant_id: string;
  name: string;
  category: string;
  schedule_cron: string;
  status: WorkflowStatus;
  last_duration_ms: number;
  last_run_at: string | null;
  updated_at: string;
}

export interface BackgroundJobRecord {
  id: string;
  tenant_id: string;
  workflow_id: string;
  workflow_name?: string;
  triggered_by_user_id: string;
  status: JobStatus;
  attempts: number;
  execution_ms: number | null;
  error_message: string | null;
  created_at: string;
  started_at: string | null;
  completed_at: string | null;
}

export interface AuthTokenClaims {
  sub: string;
  email: string;
  fullName: string;
  tenantId: string;
  role: Role;
  authMethod: "jwt" | "oauth2";
}

export interface RequestAuthContext {
  userId: string;
  email: string;
  fullName: string;
  tenantId: string;
  role: Role;
  authMethod: "jwt" | "oauth2";
}