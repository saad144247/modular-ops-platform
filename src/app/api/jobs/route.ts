import { NextRequest, NextResponse } from "next/server";
import { queryWithTenant } from "@/lib/db";
import { HttpAuthError, resolveTenantAuthContext } from "@/lib/middleware-context";
import { assertPermission } from "@/lib/rbac";
import type { BackgroundJobRecord } from "@/lib/types";

export async function GET(req: NextRequest) {
  try {
    const requestedTenantId = req.nextUrl.searchParams.get("tenantId");
    const authCtx = await resolveTenantAuthContext(req, requestedTenantId);
    assertPermission(authCtx.role, "job:read");

    const result = await queryWithTenant<BackgroundJobRecord>(
      authCtx.tenantId,
      `
      SELECT
        j.id,
        j.tenant_id,
        j.workflow_id,
        w.name AS workflow_name,
        j.triggered_by_user_id,
        j.status,
        j.attempts,
        j.execution_ms,
        j.error_message,
        j.created_at,
        j.started_at,
        j.completed_at
      FROM background_jobs j
      INNER JOIN workflows w ON w.id = j.workflow_id AND w.tenant_id = j.tenant_id
      WHERE j.tenant_id = $1
      ORDER BY j.created_at DESC
      LIMIT 50
      `,
      [authCtx.tenantId]
    );

    return NextResponse.json({
      tenantId: authCtx.tenantId,
      jobs: result.rows,
    });
  } catch (err) {
    if (err instanceof HttpAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    const statusCode = (err as { statusCode?: number }).statusCode;
    if (statusCode === 403) {
      return NextResponse.json({ error: (err as Error).message }, { status: 403 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load background jobs." },
      { status: 500 }
    );
  }
}