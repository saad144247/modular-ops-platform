import { NextRequest, NextResponse } from "next/server";
import { dbPool } from "@/lib/db";
import { HttpAuthError, resolveTenantAuthContext } from "@/lib/middleware-context";
import { assertPermission } from "@/lib/rbac";
import { enqueueWorkflowJob, processNextQueuedJob } from "@/lib/job-runner";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: workflowId } = await context.params;
    const body = await req.json().catch(() => ({}));
    const bodyTenantId = typeof body.tenantId === "string" ? body.tenantId : undefined;

    const authCtx = await resolveTenantAuthContext(req, bodyTenantId);
    assertPermission(authCtx.role, "workflow:trigger");

    const job = await enqueueWorkflowJob({
      tenantId: authCtx.tenantId,
      workflowId,
      triggeredByUserId: authCtx.userId,
      payload: typeof body.payload === "object" && body.payload !== null ? body.payload : {},
    });

    await dbPool.query(
      `
      INSERT INTO audit_logs (tenant_id, actor_user_id, actor_role, action, resource_id, outcome)
      VALUES ($1, $2, $3, 'workflow.job.enqueued', $4, 'ALLOWED')
      `,
      [authCtx.tenantId, authCtx.userId, authCtx.role, job.id]
    );

    let finalJob = job;
    try {
      const ran = await processNextQueuedJob();
      if (ran) {
        finalJob = ran;
      }
    } catch {
      // Keep enqueued job if inline execution is not available
    }

    return NextResponse.json({ job: finalJob }, { status: 202 });
  } catch (err) {
    if (err instanceof HttpAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    const statusCode = (err as { statusCode?: number }).statusCode;
    if (statusCode === 403) {
      return NextResponse.json({ error: (err as Error).message }, { status: 403 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to trigger background job." },
      { status: 400 }
    );
  }
}
