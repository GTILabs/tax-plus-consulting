/*
 * Lists the migrations in drizzle/ that the database hasn't applied yet, and applies them on request.
 *
 *   bun scripts/db-pending.ts           # read-only report
 *   bun scripts/db-pending.ts --apply   # apply them, then confirm that nothing is left
 *
 * Applies with drizzle-orm's migrator (same history table as `drizzle-kit migrate`), because
 * drizzle-kit hides the SQL error when a migration fails outside a terminal.
 */
import { sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import journal from "../drizzle/meta/_journal.json";
import { db, pool } from "./db";

/** Same rule as drizzle's migrator: everything newer than the last applied migration is pending. */
async function lastAppliedAt() {
  const table = await db.execute<{ name: string | null }>(
    sql`select to_regclass('drizzle.__drizzle_migrations')::text as name`,
  );
  if (!table.rows[0]?.name) return 0;
  const last = await db.execute<{ at: string | null }>(
    sql`select max(created_at) as at from drizzle.__drizzle_migrations`,
  );
  return Number(last.rows[0]?.at ?? 0);
}

async function report() {
  const last = await lastAppliedAt();
  const pending = journal.entries.filter((entry) => entry.when > last);
  console.log(`${pending.length} pending migration(s)`);
  for (const { tag } of pending) console.log(`- ${tag}`);
  return pending.length;
}

try {
  const pending = await report();
  if (pending > 0 && process.argv.includes("--apply")) {
    await migrate(db, { migrationsFolder: "drizzle" });
    console.log("Applied. Checking again:");
    if ((await report()) > 0) process.exitCode = 1;
  }
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await pool.end();
}
