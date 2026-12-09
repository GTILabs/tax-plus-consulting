#!/usr/bin/env bash
# Applies pending Drizzle migrations (drizzle/*.sql) to one database.
#
#   scripts/db-migrate.sh dev    # the dev database, from .env.local (APP_DATABASE_URL_UNPOOLED)
#   scripts/db-migrate.sh prod   # the production database, pulled from Vercel's Production env
#   scripts/db-migrate.sh prod --yes   # same, without the confirmation prompt
#
# Run the dev migration before pushing to main and the prod migration before tagging a
# release, so the new code never meets a database without its columns.
set -euo pipefail
cd "$(dirname "$0")/.."

target="${1:-}"
case "$target" in
  dev)
    echo "Migrating the DEV database (.env.local)…"
    bunx drizzle-kit migrate
    ;;
  prod)
    tmp="$(mktemp)"
    trap 'rm -f "$tmp"' EXIT
    vercel env pull "$tmp" --environment=production --yes >/dev/null
    url="$(grep -E '^DATABASE_URL_UNPOOLED=' "$tmp" | cut -d= -f2- | tr -d '"' || true)"
    if [[ -z "$url" || "$url" == "[SENSITIVE]" ]]; then
      echo "Could not read DATABASE_URL_UNPOOLED from Vercel's Production env." >&2
      exit 1
    fi
    host="$(sed -E 's#^[^@]*@([^/:?]+).*#\1#' <<<"$url")"
    if [[ "${2:-}" != "--yes" ]]; then
      read -r -p "Migrate the PRODUCTION database at $host? [y/N] " answer
      [[ "$answer" =~ ^[Yy]$ ]] || { echo "Cancelled."; exit 1; }
    fi
    echo "Migrating the PRODUCTION database at $host…"
    # Empty APP_* values keep .env.local's dev override from being loaded (src/lib/db/url.ts).
    APP_DATABASE_URL="" APP_DATABASE_URL_UNPOOLED="" DATABASE_URL="$url" DATABASE_URL_UNPOOLED="$url" bunx drizzle-kit migrate
    ;;
  *)
    echo "Usage: scripts/db-migrate.sh dev|prod" >&2
    exit 2
    ;;
esac
