/** Postgres error code of a failed query; Drizzle wraps the driver's error in `cause`. */
export function pgCode(error: unknown): string | undefined {
  const e = error as { code?: string; cause?: { code?: string } } | null;
  return e?.cause?.code ?? e?.code;
}

export const UNIQUE_VIOLATION = "23505";
/** The code runs against a database whose migrations have not been applied yet. */
export const UNDEFINED_TABLE = "42P01";
