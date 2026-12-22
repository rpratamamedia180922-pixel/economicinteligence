import { defineConfig } from "drizzle-kit";
import * as dotenv from "dotenv";

dotenv.config();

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
  return Number.isInteger(n) && n >= 1 && n <= 65535 ? n : 5432;
}

const rawConn = process.env.DATABASE_URL || process.env.POSTGRES_URL;
const connectionString = isValidPostgresUrl(rawConn) ? rawConn.trim() : undefined;
const sqlHost = process.env.SQL_HOST?.trim();
const sqlDbName = process.env.SQL_DB_NAME;
const user = process.env.SQL_ADMIN_USER || process.env.SQL_USER;
const password = process.env.SQL_ADMIN_PASSWORD || process.env.SQL_PASSWORD;
const isCloudSqlSocket = Boolean(sqlHost && sqlHost.startsWith("/") && sqlDbName && user && password);

if (!connectionString && (!sqlHost || !sqlDbName || !user || !password)) {
  throw new Error(
    "Set a valid DATABASE_URL (or SQL_HOST, SQL_DB_NAME, SQL_ADMIN_USER/SQL_USER, SQL_ADMIN_PASSWORD/SQL_PASSWORD) in environment variables."
  );
}

export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  schemaFilter: ["public"],
  dbCredentials: !isCloudSqlSocket && connectionString
    ? {
        url: connectionString,
      }
    : {
        host: sqlHost!,
        port: parseValidPort(process.env.SQL_PORT),
        user: user!,
        password: password!,
        database: sqlDbName!,
        ssl: process.env.SQL_SSL === "true" || process.env.SQL_SSL === "1" ? { rejectUnauthorized: false } : false,
      },
  verbose: true,
});
