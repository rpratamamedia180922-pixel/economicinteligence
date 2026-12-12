import fs from "fs";
import path from "path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle as drizzleNodePg, NodePgDatabase } from "drizzle-orm/node-postgres";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { Pool, PoolConfig } from "pg";
import { EMBEDDED_SCHEMA_STATEMENTS } from "./embeddedSchema.ts";
import * as schema from "./schema.ts";

declare global {
  var _postgresPool: Pool | undefined;
  var _pgliteClient: PGlite | undefined;
  var _embeddedSchemaReady: Promise<void> | undefined;
}

export function isDatabaseConfigured(): boolean {
  return Boolean(
    process.env.DATABASE_URL ||
      process.env.POSTGRES_URL ||
      (process.env.SQL_HOST && process.env.SQL_DB_NAME)
  );
}

export function isEmbeddedDatabaseMode(): boolean {
  if (process.env.USE_EMBEDDED_DB === "true") return true;
  if (isDatabaseConfigured()) return false;
  const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
  return !isServerless;
}

export function getEmbeddedDatabaseDir(): string | undefined {
  if (process.env.EMBEDDED_DB_DIR) {
    return process.env.EMBEDDED_DB_DIR;
  }
  if (process.env.VITEST === "true" || process.env.NODE_ENV === "test") {
    return undefined; // in-memory PGlite for automated tests
  }
  return path.resolve(process.cwd(), ".local-data", "pgdata");
}

export function getDatabaseMode(): { mode: "postgres" | "embedded-pglite"; dataDir?: string } {
  if (isEmbeddedDatabaseMode()) {
    return {
      mode: "embedded-pglite",
      dataDir: getEmbeddedDatabaseDir() ?? "memory://",
    };
  }
  return { mode: "postgres" };
}

function buildPoolConfig(): PoolConfig {
  const connectionString = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);

  if (connectionString) {
    const isLocal =
      connectionString.includes("localhost") ||
      connectionString.includes("127.0.0.1") ||
      connectionString.includes("sslmode=disable");

    return {
      connectionString,
      ssl: isLocal ? false : { rejectUnauthorized: false },
      max: isServerless ? 5 : 10,
      idleTimeoutMillis: isServerless ? 10000 : 30000,
      connectionTimeoutMillis: 10000,
    };
  }

  const useSsl = process.env.SQL_SSL === "true";
  return {
    host: process.env.SQL_HOST,
    port: process.env.SQL_PORT ? Number(process.env.SQL_PORT) : 5432,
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

function getOrCreatePglite(): PGlite {
  if (!global._pgliteClient) {
    const dataDir = getEmbeddedDatabaseDir();
    if (dataDir) {
      fs.mkdirSync(dataDir, { recursive: true });
      global._pgliteClient = new PGlite(dataDir);
    } else {
      global._pgliteClient = new PGlite();
    }
  }
  return global._pgliteClient;
}

const useEmbedded = isEmbeddedDatabaseMode();
const pool = useEmbedded ? null : createPool();
const pgliteClient = useEmbedded ? getOrCreatePglite() : null;

export const db: NodePgDatabase<typeof schema> = useEmbedded
  ? (drizzlePglite(pgliteClient!, { schema }) as unknown as NodePgDatabase<typeof schema>)
  : drizzleNodePg(pool!, { schema });

export async function ensureDatabaseReady(): Promise<void> {
  if (!useEmbedded || !pgliteClient) return;
  if (!global._embeddedSchemaReady) {
    global._embeddedSchemaReady = (async () => {
      await pgliteClient.waitReady;
      const countRes = await pgliteClient.query<{ cnt: string }>(
        "SELECT count(*)::text AS cnt FROM information_schema.tables WHERE table_schema = 'public'"
      );
      const existingTables = Number(countRes.rows[0]?.cnt ?? 0);
      if (existingTables < 79) {
        for (const stmt of EMBEDDED_SCHEMA_STATEMENTS) {
          await pgliteClient.exec(stmt);
        }
      }
    })().catch((err) => {
      global._embeddedSchemaReady = undefined;
      throw err;
    });
  }
  return global._embeddedSchemaReady;
}

export async function closeDatabase(): Promise<void> {
  if (global._pgliteClient) {
    const client = global._pgliteClient;
    global._pgliteClient = undefined;
    global._embeddedSchemaReady = undefined;
    await client.close();
  }
  if (global._postgresPool) {
    const p = global._postgresPool;
    global._postgresPool = undefined;
    await p.end();
  }
}

export async function checkDatabaseHealth(timeoutMs = 3000): Promise<{
  configured: boolean;
  connected: boolean;
  latencyMs: number | null;
  mode: "postgres" | "embedded-pglite";
  dataDir?: string;
  error?: string;
}> {
  if (useEmbedded && pgliteClient) {
    const start = Date.now();
    try {
      await ensureDatabaseReady();
      await pgliteClient.query("SELECT 1");
      return {
        configured: true,
        connected: true,
        latencyMs: Date.now() - start,
        mode: "embedded-pglite",
        dataDir: getEmbeddedDatabaseDir() ?? "memory://",
      };
    } catch (err) {
      return {
        configured: true,
        connected: false,
        latencyMs: Date.now() - start,
        mode: "embedded-pglite",
        dataDir: getEmbeddedDatabaseDir() ?? "memory://",
        error: err instanceof Error ? err.message : "Embedded database failed to initialize",
      };
    }
  }

  const configured = isDatabaseConfigured();
  if (!configured) {
    return {
      configured: false,
      connected: false,
      latencyMs: null,
      mode: "postgres",
      error: "Database environment variables (DATABASE_URL or SQL_HOST/SQL_DB_NAME) are not configured.",
    };
  }

  const start = Date.now();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      pool!.query("SELECT 1"),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error("Database health check timed out")), timeoutMs);
      }),
    ]);
    return {
      configured: true,
      connected: true,
      latencyMs: Date.now() - start,
      mode: "postgres",
    };
  } catch (err) {
    return {
      configured: true,
      connected: false,
      latencyMs: Date.now() - start,
      mode: "postgres",
      error: err instanceof Error ? err.message : "Database connection failed",
    };
  } finally {
    if (timer) clearTimeout(timer);
  }
}
