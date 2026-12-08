#!/usr/bin/env bash
# Points the dev site (Vercel Preview) and local development (Vercel Development) at the Neon
# branch "dev" by setting APP_DATABASE_URL and APP_DATABASE_URL_UNPOOLED, which override the Neon
# integration's DATABASE_URL (see src/lib/db/url.ts). Production has no override and keeps using
# the integration (branch "main"). The integration itself is left untouched.
#
# Get both connection strings from Neon → Branches → dev → Connect (pooled, then with
# "Connection pooling" off). They are read without echo and never printed.
# Values are stored --no-sensitive: GitHub Actions builds with `vercel pull`, which only gets
# "[SENSITIVE]" for a sensitive variable and the build then fails.
#
# Usage (in your own terminal): scripts/set-dev-database.sh
#        scripts/set-dev-database.sh --from-development   (reuse the values already set for Development)
set -euo pipefail
cd "$(dirname "$0")/.."

if [[ "${1:-}" == --from-development ]]; then
  umask 077
  TMP=$(mktemp -d)
  trap 'rm -rf "$TMP"' EXIT
  vercel env pull "$TMP/env" --environment=development --yes >/dev/null
  val() { grep -E "^$1=" "$TMP/env" | head -1 | cut -d= -f2- | sed -e 's/^"//' -e 's/"$//'; }
  POOLED=$(val APP_DATABASE_URL)
  UNPOOLED=$(val APP_DATABASE_URL_UNPOOLED)
else
  read -rsp "Connection string branch dev — POOLED (host berisi -pooler): " POOLED; echo
  read -rsp "Connection string branch dev — UNPOOLED (tanpa -pooler): " UNPOOLED; echo
fi
[[ "$POOLED" == postgres* && "$POOLED" == *-pooler* ]] || { echo "URL pooled tidak valid (harus postgres... dengan -pooler)." >&2; exit 1; }
[[ "$UNPOOLED" == postgres* && "$UNPOOLED" != *-pooler* ]] || { echo "URL unpooled tidak valid (postgres... tanpa -pooler)." >&2; exit 1; }

set_var() { # <name> <value> <environment>
  vercel env rm "$1" "$3" --yes >/dev/null 2>&1 || true
  # Preview takes an optional git branch; "" applies it to every preview branch without a prompt.
  if [[ "$3" == preview ]]; then printf '%s' "$2" | vercel env add "$1" preview "" --no-sensitive >/dev/null
  else printf '%s' "$2" | vercel env add "$1" "$3" >/dev/null; fi
  echo "  $1 → $3"
}

echo "Mengisi env Vercel untuk Preview dan Development:"
for env in preview development; do
  set_var APP_DATABASE_URL "$POOLED" "$env"
  set_var APP_DATABASE_URL_UNPOOLED "$UNPOOLED" "$env"
done

# Local scripts read .env.local; point them at dev too (never the production database by default).
vercel env pull .env.local --environment=development --yes >/dev/null
echo ".env.local diperbarui (APP_DATABASE_URL → database dev)."
echo "Selesai. Minta Claude me-redeploy dev dan menjalankan ulang infra/db-backup/set-secret.sh."
