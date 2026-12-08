/**
 * Neon connection strings use sslmode=require, which node-postgres warns will
 * change meaning. Neon serves publicly trusted certificates, so pin the strict
 * mode explicitly.
 */
export function withVerifiedSsl(connectionString: string) {
  const url = new URL(connectionString);
  if (url.searchParams.get("sslmode") === "require") url.searchParams.set("sslmode", "verify-full");
  return url.toString();
}

/*
 * Which database to use. The Neon integration sets DATABASE_URL(_UNPOOLED) for every Vercel
 * environment and points at the production branch; APP_DATABASE_URL(_UNPOOLED) overrides it and
 * is set only for Preview and Development (the Neon branch "dev"), so the dev site never touches
 * production data. See scripts/set-dev-database.sh.
 */

/** Pooled URL for the app (PgBouncer). */
export function pooledDatabaseUrl() {
  return process.env.APP_DATABASE_URL || process.env.DATABASE_URL || "";
}

/** Direct URL for migrations and scripts (PgBouncer's transaction mode breaks them). */
export function directDatabaseUrl() {
  if (process.env.APP_DATABASE_URL) return process.env.APP_DATABASE_URL_UNPOOLED || process.env.APP_DATABASE_URL;
  return process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL || "";
}
