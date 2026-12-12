import { NextResponse } from "next/server";
import { dbPool } from "@/lib/db";

export async function GET() {
  const started = Date.now();
  try {
    await dbPool.query("SELECT 1");
    return NextResponse.json({
      status: "ok",
      database: "connected",
      latencyMs: Date.now() - started,
    });
  } catch (err) {
    return NextResponse.json(
      {
        status: "degraded",
        error: err instanceof Error ? err.message : "Database check failed",
      },
      { status: 503 }
    );
  }
}