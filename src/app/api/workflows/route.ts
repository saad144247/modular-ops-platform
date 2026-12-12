import { NextRequest, NextResponse } from "next/server";
import { queryWithTenant } from "@/lib/db";
import { HttpAuthError, resolveTenantAuthContext } from "@/lib/middleware-context";
import { assertPermission } from "@/lib/rbac";
import type { WorkflowRecord } from "@/lib/types";

export async function GET(req: NextRequest) {
  try {
    const requestedTenantId = req.nextUrl.searchParams.get("tenantId");
    const authCtx = await resolveTenantAuthContext(req, requestedTenantId);
    assertPermission(authCtx.role, "workflow:read");

    const startedAt = Date.now();

    const result = await queryWithTenant<WorkflowRecord>(
      authCtx.tenantId,
      `
      SELECT
        id,
        tenant_id,
        name,
        category,
        schedule_cron,
        status,
        last_duration_ms,
        last_run_at,
        updated_at
      FROM workflows
      WHERE tenant_id = $1
      ORDER BY updated_at DESC, id ASC
      `,
      [authCtx.tenantId]
    );

    return NextResponse.json({
      tenantId: authCtx.tenantId,
      role: authCtx.role,
      dbQueryMs: Date.now() - startedAt,
      workflows: result.rows,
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
      { error: err instanceof Error ? err.message : "Failed to fetch workflows." },
      { status: 500 }
    );
  }
}