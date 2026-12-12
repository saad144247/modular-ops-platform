import { NextRequest, NextResponse } from "next/server";
import { dbPool } from "@/lib/db";
import { signAccessToken, verifyPassword } from "@/lib/auth";
import type { Role } from "@/lib/types";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";
    const requestedTenantId = typeof body.tenantId === "string" ? body.tenantId : undefined;

    if (!email || !password) {
      return NextResponse.json(
        { error: "Email and password are required." },
        { status: 400 }
      );
    }

    const userRes = await dbPool.query<{
      id: string;
      email: string;
      full_name: string;
      password_hash: string;
    }>(
      `
      SELECT id, email, full_name, password_hash
      FROM users
      WHERE LOWER(email) = $1
      LIMIT 1
      `,
      [email]
    );

    const user = userRes.rows[0];
    if (!user || !verifyPassword(password, user.password_hash)) {
      return NextResponse.json(
        { error: "Invalid credentials." },
        { status: 401 }
      );
    }

    const membershipsRes = await dbPool.query<{
      tenant_id: string;
      role: Role;
    }>(
      `
      SELECT tenant_id, role
      FROM organization_memberships
      WHERE user_id = $1
      ORDER BY created_at ASC
      `,
      [user.id]
    );

    if (membershipsRes.rows.length === 0) {
      return NextResponse.json(
        { error: "User has no active organization memberships." },
        { status: 403 }
      );
    }

    const activeMembership = requestedTenantId
      ? membershipsRes.rows.find((m) => m.tenant_id === requestedTenantId)
      : membershipsRes.rows[0];

    if (!activeMembership) {
      return NextResponse.json(
        { error: "User does not belong to the requested organization." },
        { status: 403 }
      );
    }

    const token = await signAccessToken({
      sub: user.id,
      email: user.email,
      fullName: user.full_name,
      tenantId: activeMembership.tenant_id,
      role: activeMembership.role,
      authMethod: "jwt",
    });

    return NextResponse.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.full_name,
        tenantId: activeMembership.tenant_id,
        role: activeMembership.role,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Authentication error." },
      { status: 500 }
    );
  }
}