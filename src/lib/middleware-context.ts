import type { NextRequest } from "next/server";
import { verifyAccessToken } from "./auth";
import { dbPool } from "./db";
import type { RequestAuthContext, Role } from "./types";

export class HttpAuthError extends Error {
  public readonly statusCode: number;

  constructor(message: string, statusCode: number) {
    super(message);
    this.statusCode = statusCode;
  }
}

/**
 * Extracts and verifies JWT/OAuth2 bearer token, validates requested tenantId
 * against the user's actual organization_memberships row in PostgreSQL, and
 * returns a verified tenant- and role-scoped RequestAuthContext.
 */
export async function resolveTenantAuthContext(
  req: NextRequest,
  explicitTenantId?: string | null
): Promise<RequestAuthContext> {
  const authHeader = req.headers.get("authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    throw new HttpAuthError("Missing or malformed Bearer authorization token.", 401);
  }

  const rawToken = authHeader.slice("Bearer ".length).trim();
  if (!rawToken) {
    throw new HttpAuthError("Empty bearer token.", 401);
  }

  let claims;
  try {
    claims = await verifyAccessToken(rawToken);
  } catch {
    throw new HttpAuthError("Invalid or expired JWT/OAuth2 token.", 401);
  }

  const headerTenantId = req.headers.get("x-tenant-id");
  const targetTenantId = explicitTenantId || headerTenantId || claims.tenantId;

  if (!targetTenantId) {
    throw new HttpAuthError("Tenant context is required.", 400);
  }

  if (targetTenantId !== claims.tenantId) {
    throw new HttpAuthError(
      "Cross-tenant access denied: requested tenant does not match token tenant scope.",
      403
    );
  }

  const membershipResult = await dbPool.query<{ role: Role }>(
    `
    SELECT role
    FROM organization_memberships
    WHERE tenant_id = $1 AND user_id = $2
    LIMIT 1
    `,
    [targetTenantId, claims.sub]
  );

  const membership = membershipResult.rows[0];
  if (!membership) {
    throw new HttpAuthError("User is not a member of the requested organization.", 403);
  }

  return {
    userId: claims.sub,
    email: claims.email,
    fullName: claims.fullName,
    tenantId: targetTenantId,
    role: membership.role,
    authMethod: claims.authMethod,
  };
}