import crypto from "node:crypto";
import { SignJWT, jwtVerify } from "jose";
import type { AuthTokenClaims, Role } from "./types";

const encoder = new TextEncoder();

function getJwtSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET ?? "dev-super-secret-jwt-key-change-in-production-2026";
  return encoder.encode(secret);
}

export function verifyPassword(plainText: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 2) {
    return false;
  }

  const [salt, originalHex] = parts;
  const derivedBuf = crypto.scryptSync(plainText, salt, 64);
  const originalBuf = Buffer.from(originalHex, "hex");

  if (derivedBuf.length !== originalBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(derivedBuf, originalBuf);
}

export async function signAccessToken(claims: AuthTokenClaims): Promise<string> {
  return new SignJWT({
    email: claims.email,
    fullName: claims.fullName,
    tenantId: claims.tenantId,
    role: claims.role,
    authMethod: claims.authMethod,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(claims.sub)
    .setIssuedAt()
    .setExpirationTime("12h")
    .sign(getJwtSecret());
}

export async function verifyAccessToken(token: string): Promise<AuthTokenClaims> {
  const { payload } = await jwtVerify(token, getJwtSecret(), {
    algorithms: ["HS256"],
  });

  const sub = payload.sub;
  const email = typeof payload.email === "string" ? payload.email : "";
  const fullName = typeof payload.fullName === "string" ? payload.fullName : "";
  const tenantId = typeof payload.tenantId === "string" ? payload.tenantId : "";
  const role = payload.role as Role | undefined;
  const authMethod = payload.authMethod === "oauth2" ? "oauth2" : "jwt";

  if (!sub || !email || !tenantId || !role || !["ADMIN", "MANAGER", "MEMBER"].includes(role)) {
    throw new Error("Invalid token claims structure.");
  }

  return {
    sub,
    email,
    fullName,
    tenantId,
    role,
    authMethod,
  };
}