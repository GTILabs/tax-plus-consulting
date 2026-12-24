#!/usr/bin/env bash
# Checks or migrates the DEV database from GitHub Actions (.github/workflows/migrate-dev.yml).
# Usage: migrate-dev.sh check|migrate [env-file]   (env-file comes from `vercel pull --environment=preview`)
#
# The Preview env holds two databases: APP_DATABASE_URL* is the Neon branch "dev", DATABASE_URL* is
# the integration's production branch (see src/lib/db/url.ts). This refuses to run unless the dev
# override is there and points at a different server than production.
set -euo pipefail
cd "$(dirname "$0")/../.."

action="${1:-}"
env_file="${2:-.vercel/.env.preview.local}"
[[ "$action" == check || "$action" == migrate ]] || { echo "Usage: migrate-dev.sh check|migrate [env-file]" >&2; exit 2; }

summary() { echo "$1" | tee -a "${GITHUB_STEP_SUMMARY:-/dev/null}"; }
fail() { echo "::error::$1"; echo "❌ $1" >> "${GITHUB_STEP_SUMMARY:-/dev/null}"; exit 1; }
val() { grep -E "^$1=" "$env_file" | head -1 | cut -d= -f2- | sed -e 's/^"//' -e 's/"$//' || true; }
# Host without Neon's "-pooler" suffix, so pooled and direct URLs of one branch compare equal.
host() { sed -E 's#^[^@]*@([^/:?]+).*#\1#; s#-pooler##' <<<"$1"; }

[[ -f "$env_file" ]] || fail "File env Preview dari Vercel tidak ditemukan."
dev_url="$(val APP_DATABASE_URL_UNPOOLED)"
prod_url="$(val DATABASE_URL_UNPOOLED)"
[[ -n "$prod_url" ]] || prod_url="$(val DATABASE_URL)"

for url in "$dev_url" "$prod_url"; do
  if [[ -n "${GITHUB_ACTIONS:-}" && "$url" == postgres* ]]; then echo "::add-mask::$url"; fi
done
[[ "$dev_url" == postgres* ]] || fail "APP_DATABASE_URL_UNPOOLED (database dev) tidak terbaca di env Preview Vercel. Tidak ada yang diubah."
[[ "$prod_url" == postgres* ]] || fail "DATABASE_URL (production) tidak terbaca, jadi tidak bisa dipastikan targetnya bukan production. Tidak ada yang diubah."
[[ "$(host "$dev_url")" != "$(host "$prod_url")" ]] || fail "Database dev dan production ada di server yang sama. Dibatalkan, tidak ada yang diubah."

export APP_DATABASE_URL="$dev_url" APP_DATABASE_URL_UNPOOLED="$dev_url"

summary "### Database dev"
if [[ "$action" == check ]]; then
  bun scripts/db-pending.ts | tee -a "${GITHUB_STEP_SUMMARY:-/dev/null}" || fail "Database dev tidak bisa dibaca."
  summary ""
  summary "Hanya dicek, tidak ada yang diubah."
else
  bun scripts/db-pending.ts --apply | tee -a "${GITHUB_STEP_SUMMARY:-/dev/null}" || fail "Update gagal, penyebabnya ada di log langkah ini."
  summary ""
  summary "✅ Database dev sudah sesuai dengan kode di main."
fi
