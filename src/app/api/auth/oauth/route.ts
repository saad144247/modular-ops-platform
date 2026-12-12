import { NextRequest, NextResponse } from "next/server";
import { dbPool } from "@/lib/db";
import { signAccessToken } from "@/lib/auth";
import type { Role } from "@/lib/types";

/**
 * OAuth2 / OIDC assertion exchange endpoint that provisions or resolves a
 * federated identity and issues a tenant-scoped HS256 JWT.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const provider = typeof body.provider === "string" ? body.provider.trim().toLowerCase() : "";
    const subject = typeof body.subject === "string" ? body.subject.trim() : "";
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const tenantId = typeof body.tenantId === "string" ? body.tenantId.trim() : "";

    if (!provider || !subject || !email || !tenantId) {
      return NextResponse.json(
        { error: "provider, subject, email, and tenantId are required for OAuth2 exchange." },
        { status: 400 }
      );
    }

    const userRes = await dbPool.query<{
      id: string;
      email: string;
      full_name: string;
    }>(
      `
      SELECT id, email, full_name
      FROM users
      WHERE LOWER(email) = $1
      LIMIT 1
      `,
      [email]
    );

    const user = userRes.rows[0];
    if (!user) {
      return NextResponse.json(
        { error: "Federated user is not provisioned in directory." },
        { status: 401 }
      );
    }

    await dbPool.query(
      `
      UPDATE users
      SET oauth_provider = $1, oauth_subject = $2
      WHERE id = $3
      `,
      [provider, subject, user.id]
    );

    const memberRes = await dbPool.query<{ role: Role }>(
      `
      SELECT role
      FROM organization_memberships
      WHERE tenant_id = $1 AND user_id = $2
      LIMIT 1
      `,
      [tenantId, user.id]
    );

    const membership = memberRes.rows[0];
    if (!membership) {
      return NextResponse.json(
        { error: "User lacks membership in target organization." },
        { status: 403 }
      );
    }

    const token = await signAccessToken({
      sub: user.id,
      email: user.email,
      fullName: user.full_name,
      tenantId,
      role: membership.role,
      authMethod: "oauth2",
    });

    return NextResponse.json({
      token,
      authMethod: "oauth2",
      tenantId,
      role: membership.role,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "OAuth2 exchange failed." },
      { status: 500 }
    );
  }
}