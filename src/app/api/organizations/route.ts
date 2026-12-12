import { NextRequest, NextResponse } from "next/server";
import { dbPool } from "@/lib/db";
import { HttpAuthError, resolveTenantAuthContext } from "@/lib/middleware-context";
import type { OrganizationRecord } from "@/lib/types";

export async function GET(req: NextRequest) {
  try {
    const authCtx = await resolveTenantAuthContext(req);

    const result = await dbPool.query<OrganizationRecord>(
      `
      SELECT
        o.id,
        o.name,
        o.slug,
        o.region,
        m.role
      FROM organization_memberships m
      INNER JOIN organizations o ON o.id = m.tenant_id
      WHERE m.user_id = $1
      ORDER BY o.name ASC
      `,
      [authCtx.userId]
    );

    return NextResponse.json({
      activeTenantId: authCtx.tenantId,
      organizations: result.rows,
    });
  } catch (err) {
    if (err instanceof HttpAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load organizations." },
      { status: 500 }
    );
  }
}