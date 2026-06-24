import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import * as schema from "../schema/index.js";
import { env } from "../config/env.js";

/**
 * postgres.js client + Drizzle instance.
 * `max: 1` on the migrator connection avoids Neon/pool races during push.
 */
const connectionString = env.databaseUrl;

const queryClient = postgres(connectionString, {
  max: 10,
  prepare: false,
  ssl: env.databaseUrl.includes("neon.tech")
    ? { rejectUnauthorized: false }
    : undefined,
});

export const db = drizzle(queryClient, { schema });
export { schema };
