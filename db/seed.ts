import crypto from "node:crypto";
import { Pool } from "pg";
import dotenv from "dotenv";

dotenv.config();

const TENANT_ACME_ID = "11111111-1111-4111-8111-111111111111";
const TENANT_NORTHWIND_ID = "22222222-2222-4222-8222-222222222222";

const USER_ADMIN_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1";
const USER_MANAGER_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2";
const USER_MEMBER_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3";

function hashPassword(plain: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(plain, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

async function seed(): Promise<void> {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not configured.");
  }

  const pool = new Pool({ connectionString, ssl: /supabase\.com|pooler\.supabase|sslmode=require/i.test(connectionString) ? { rejectUnauthorized: false } : undefined });

  try {
    await pool.query("BEGIN");

    await pool.query(
      `
      INSERT INTO organizations (id, name, slug, region)
      VALUES
        ($1, 'Acme Global Operations', 'acme-ops', 'us-east-1'),
        ($2, 'Northwind Logistics', 'northwind-logistics', 'eu-central-1')
      ON CONFLICT (id) DO UPDATE SET
        name = EXCLUDED.name,
        slug = EXCLUDED.slug,
        region = EXCLUDED.region;
      `,
      [TENANT_ACME_ID, TENANT_NORTHWIND_ID]
    );

    const adminHash = hashPassword("AdminPass123!");
    const managerHash = hashPassword("ManagerPass123!");
    const memberHash = hashPassword("MemberPass123!");

    await pool.query(
      `
      INSERT INTO users (id, email, full_name, password_hash, oauth_provider, oauth_subject)
      VALUES
        ($1, 'admin@acme-ops.io', 'Elena Rostova', $4, 'okta', 'okta|elena-admin'),
        ($2, 'manager@acme-ops.io', 'Marcus Vance', $5, 'google', 'google|marcus-mgr'),
        ($3, 'member@acme-ops.io', 'Priya Nair', $6, 'github', 'github|priya-mem')
      ON CONFLICT (id) DO UPDATE SET
        email = EXCLUDED.email,
        full_name = EXCLUDED.full_name,
        password_hash = EXCLUDED.password_hash;
      `,
      [USER_ADMIN_ID, USER_MANAGER_ID, USER_MEMBER_ID, adminHash, managerHash, memberHash]
    );

    await pool.query(
      `
      INSERT INTO organization_memberships (tenant_id, user_id, role)
      VALUES
        ($1, $3, 'ADMIN'),
        ($1, $4, 'MANAGER'),
        ($1, $5, 'MEMBER'),
        ($2, $3, 'ADMIN'),
        ($2, $4, 'MEMBER')
      ON CONFLICT (tenant_id, user_id) DO UPDATE SET
        role = EXCLUDED.role;
      `,
      [TENANT_ACME_ID, TENANT_NORTHWIND_ID, USER_ADMIN_ID, USER_MANAGER_ID, USER_MEMBER_ID]
    );

    await pool.query(
      "DELETE FROM background_jobs WHERE tenant_id IN ($1, $2)",
      [TENANT_ACME_ID, TENANT_NORTHWIND_ID]
    );

    await pool.query(
      "DELETE FROM workflows WHERE tenant_id IN ($1, $2)",
      [TENANT_ACME_ID, TENANT_NORTHWIND_ID]
    );

    await pool.query(
      `
      INSERT INTO workflows (id, tenant_id, name, category, schedule_cron, status, last_duration_ms, last_run_at)
      VALUES
        ('33333333-3333-4333-8333-333333333301', $1, 'Ledger Reconciliation Batch', 'Finance Ops', '*/15 * * * *', 'COMPLETED', 14, NOW() - INTERVAL '12 minutes'),
        ('33333333-3333-4333-8333-333333333302', $1, 'SOC2 Access Drift Audit', 'Compliance', '0 */2 * * *', 'IDLE', 19, NOW() - INTERVAL '1 hour'),
        ('33333333-3333-4333-8333-333333333303', $1, 'Customer Provisioning Sync', 'Identity', '*/5 * * * *', 'IDLE', 11, NOW() - INTERVAL '4 minutes'),
        ('44444444-4444-4444-8444-444444444401', $2, 'Fleet Telemetry Sync', 'Supply Chain', '*/10 * * * *', 'COMPLETED', 16, NOW() - INTERVAL '8 minutes'),
        ('44444444-4444-4444-8444-444444444402', $2, 'Customs Manifest Validator', 'Trade Ops', '0 * * * *', 'IDLE', 22, NOW() - INTERVAL '35 minutes');
      `,
      [TENANT_ACME_ID, TENANT_NORTHWIND_ID]
    );

    await pool.query(
      `
      INSERT INTO background_jobs (id, tenant_id, workflow_id, triggered_by_user_id, payload, status, attempts, execution_ms, started_at, completed_at)
      VALUES
        ('55555555-5555-4555-8555-555555555501', $1, '33333333-3333-4333-8333-333333333301', $3, '{"batchWindow":"2026-12-12T11:00Z","strictIsolation":true}'::jsonb, 'COMPLETED', 1, 142, NOW() - INTERVAL '13 minutes', NOW() - INTERVAL '12 minutes'),
        ('66666666-6666-4666-8666-666666666601', $2, '44444444-4444-4444-8444-444444444401', $3, '{"region":"eu-central-1","vehicleCount":480}'::jsonb, 'COMPLETED', 1, 168, NOW() - INTERVAL '9 minutes', NOW() - INTERVAL '8 minutes');
      `,
      [TENANT_ACME_ID, TENANT_NORTHWIND_ID, USER_ADMIN_ID]
    );

    await pool.query("COMMIT");
    console.log("Database seed completed successfully.");
  } catch (err) {
    await pool.query("ROLLBACK");
    throw err;
  } finally {
    await pool.end();
  }
}

seed().catch((error) => {
  console.error("Seed error:", error);
  process.exit(1);
});