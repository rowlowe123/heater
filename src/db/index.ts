import { attachDatabasePool } from "@vercel/functions";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

const globalForDb = globalThis as unknown as { pool?: Pool };

// On Vercel each function instance gets its own pool, so keep it small and point
// DATABASE_URL at a pooled endpoint (Neon's "-pooler" host). Locally the default of 10 is fine.
const max = Number(process.env.DATABASE_POOL_MAX) || 10;

// Reuse one pool across hot reloads in development.
const pool =
  globalForDb.pool ??
  new Pool({ connectionString: process.env.DATABASE_URL, max, idleTimeoutMillis: 5_000 });
if (process.env.NODE_ENV !== "production") globalForDb.pool = pool;

// On Vercel, keeps the instance alive until idle connections close. A no-op elsewhere.
attachDatabasePool(pool);

export const db = drizzle(pool, { schema });
export type Db = typeof db;
export { pool };
