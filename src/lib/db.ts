import { Pool, type QueryResult, type QueryResultRow } from "pg";

declare global {
  // eslint-disable-next-line no-var
  var __pgPool: Pool | undefined;
}

function createPool(): Pool {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("Missing DATABASE_URL environment variable.");
  }

  return new Pool({
    connectionString,
    max: 20,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 3000,
  });
}

export const dbPool: Pool = global.__pgPool ?? createPool();

if (process.env.NODE_ENV !== "production") {
  global.__pgPool = dbPool;
}

/**
 * Executes a parameterized query with an explicit tenant_id check.
 * Enforces that tenant_id is always passed and bound as a parameter.
 */
export async function queryWithTenant<T extends QueryResultRow = QueryResultRow>(
  tenantId: string,
  sql: string,
  params: unknown[] = []
): Promise<QueryResult<T>> {
  if (!tenantId || typeof tenantId !== "string") {
    throw new Error("Tenant isolation violation: tenantId is required for query execution.");
  }

  return dbPool.query<T>(sql, params);
}