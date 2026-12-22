import { drizzle } from "drizzle-orm/node-postgres";
import { Pool, PoolConfig } from "pg";
import * as schema from "./schema.ts";

declare global {
  var _postgresPool: Pool | undefined;
}

function isValidPostgresUrl(raw?: string): raw is string {
  if (!raw) return false;
  const trimmed = raw.trim();
  if (!trimmed.startsWith("postgres://") && !trimmed.startsWith("postgresql://")) {
    return false;
  }
  try {
    const parsed = new URL(trimmed);
    return Boolean(parsed.hostname && parsed.pathname && parsed.pathname !== "/");
  } catch {
    return false;
  }
}

function parseValidPort(raw?: string): number {
  if (!raw) return 5432;
  const n = Number(raw.trim());
  if (Number.isInteger(n) && n >= 1 && n <= 65535) {
    return n;
  }
  return 5432;
}

export function isDatabaseConfigured(): boolean {
  const rawConn = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  return Boolean(
    isValidPostgresUrl(rawConn) ||
      (process.env.SQL_HOST && process.env.SQL_DB_NAME)
  );
}

function buildPoolConfig(): PoolConfig {
  const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
  const sqlHost = process.env.SQL_HOST?.trim();
  const isCloudSqlSocket = Boolean(sqlHost && sqlHost.startsWith("/") && process.env.SQL_DB_NAME);

  // In Cloud Run / AI Studio with mounted Cloud SQL Unix socket, always use the socket config
  if (isCloudSqlSocket) {
    return {
      host: sqlHost,
      user: process.env.SQL_USER,
      password: process.env.SQL_PASSWORD,
      database: process.env.SQL_DB_NAME,
      max: isServerless ? 5 : 10,
      idleTimeoutMillis: isServerless ? 10000 : 30000,
      connectionTimeoutMillis: 15000,
    };
  }

  const rawConn = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (isValidPostgresUrl(rawConn)) {
    const isLocal =
      rawConn.includes("localhost") ||
      rawConn.includes("127.0.0.1") ||
      rawConn.includes("sslmode=disable");

    return {
      connectionString: rawConn.trim(),
      ssl: isLocal ? false : { rejectUnauthorized: false },
      max: isServerless ? 5 : 10,
      idleTimeoutMillis: isServerless ? 10000 : 30000,
      connectionTimeoutMillis: 10000,
    };
  }

  const useSsl = process.env.SQL_SSL === "true" || process.env.SQL_SSL === "1";
  return {
    host: sqlHost,
    port: parseValidPort(process.env.SQL_PORT),
    user: process.env.SQL_USER,
    password: process.env.SQL_PASSWORD,
    database: process.env.SQL_DB_NAME,
    ssl: useSsl ? { rejectUnauthorized: false } : undefined,
    max: isServerless ? 5 : 10,
    idleTimeoutMillis: isServerless ? 10000 : 30000,
    connectionTimeoutMillis: 15000,
  };
}

export const createPool = () => {
  if (!global._postgresPool) {
    global._postgresPool = new Pool(buildPoolConfig());

    global._postgresPool.on("error", (err) => {
      console.error("Unexpected error on idle SQL pool client:", err);
    });
  }
  return global._postgresPool;
};

const pool = createPool();
export const db = drizzle(pool, { schema });

export async function checkDatabaseHealth(timeoutMs = 3000): Promise<{
  configured: boolean;
  connected: boolean;
  latencyMs: number | null;
  error?: string;
}> {
  const configured = isDatabaseConfigured();
  if (!configured) {
    return {
      configured: false,
      connected: false,
      latencyMs: null,
      error: "Database environment variables (DATABASE_URL or SQL_HOST/SQL_DB_NAME) are not configured.",
    };
  }

  const start = Date.now();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      pool.query("SELECT 1"),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error("Database health check timed out")), timeoutMs);
      }),
    ]);
    return {
      configured: true,
      connected: true,
      latencyMs: Date.now() - start,
    };
  } catch (err) {
    return {
      configured: true,
      connected: false,
      latencyMs: Date.now() - start,
      error: err instanceof Error ? err.message : "Database connection failed",
    };
  } finally {
    if (timer) clearTimeout(timer);
  }
}
