CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Organizations (Tenants)
CREATE TABLE IF NOT EXISTS organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(160) NOT NULL,
  slug VARCHAR(100) NOT NULL UNIQUE,
  region VARCHAR(64) NOT NULL DEFAULT 'us-east-1',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Users
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) NOT NULL UNIQUE,
  full_name VARCHAR(160) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  oauth_provider VARCHAR(64),
  oauth_subject VARCHAR(255),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Tenant Membership with explicit RBAC role per organization
CREATE TABLE IF NOT EXISTS organization_memberships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role VARCHAR(32) NOT NULL CHECK (role IN ('ADMIN', 'MANAGER', 'MEMBER')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, user_id)
);

-- Operational Workflows scoped strictly per tenant
CREATE TABLE IF NOT EXISTS workflows (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name VARCHAR(160) NOT NULL,
  category VARCHAR(64) NOT NULL,
  schedule_cron VARCHAR(64) NOT NULL,
  status VARCHAR(32) NOT NULL DEFAULT 'IDLE' CHECK (status IN ('IDLE', 'QUEUED', 'RUNNING', 'COMPLETED', 'FAILED')),
  last_duration_ms INTEGER NOT NULL DEFAULT 18,
  last_run_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Asynchronous Background Jobs scoped strictly per tenant
CREATE TABLE IF NOT EXISTS background_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  workflow_id UUID NOT NULL REFERENCES workflows(id) ON DELETE CASCADE,
  triggered_by_user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  status VARCHAR(32) NOT NULL DEFAULT 'QUEUED' CHECK (status IN ('QUEUED', 'RUNNING', 'COMPLETED', 'FAILED')),
  attempts INTEGER NOT NULL DEFAULT 0,
  execution_ms INTEGER,
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ
);

-- Audit log for permission & tenant enforcement visibility
CREATE TABLE IF NOT EXISTS audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  actor_user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  actor_role VARCHAR(32) NOT NULL,
  action VARCHAR(120) NOT NULL,
  resource_id UUID,
  outcome VARCHAR(32) NOT NULL CHECK (outcome IN ('ALLOWED', 'DENIED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- High-selectivity composite indexes for sub-50ms tenant-scoped operational queries
CREATE INDEX IF NOT EXISTS idx_memberships_tenant_user
  ON organization_memberships (tenant_id, user_id);

CREATE INDEX IF NOT EXISTS idx_workflows_tenant_updated
  ON workflows (tenant_id, updated_at DESC, id);

CREATE INDEX IF NOT EXISTS idx_workflows_tenant_status
  ON workflows (tenant_id, status);

CREATE INDEX IF NOT EXISTS idx_jobs_tenant_status_created
  ON background_jobs (tenant_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_jobs_queue_poll
  ON background_jobs (status, created_at ASC)
  WHERE status = 'QUEUED';

CREATE INDEX IF NOT EXISTS idx_audit_logs_tenant_created
  ON audit_logs (tenant_id, created_at DESC);