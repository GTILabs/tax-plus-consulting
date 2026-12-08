#!/usr/bin/env bash
# Copies DATABASE_URL_UNPOOLED from Vercel into Secrets Manager without printing it:
# Production -> taxplus/db-backup/prod, Preview (dev) -> taxplus/db-backup/dev, RESEND_API_KEY -> taxplus/db-backup/resend.
# Run by the account owner, again whenever a database URL changes (e.g. after dev and prod are split).
# Usage: infra/db-backup/set-secret.sh   (AWS profile defaults to "taxplus")
set -euo pipefail
cd "$(dirname "$0")/../.."

PROFILE="${AWS_PROFILE:-taxplus}"
REGION="${AWS_REGION:-ap-southeast-2}"
umask 077
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT

copy() { # <vercel environment> <target>
  vercel env pull "$TMP/env" --environment="$1" --yes >/dev/null
  local url
  # APP_DATABASE_URL_UNPOOLED (dev override, see src/lib/db/url.ts) wins over the integration's URL.
  # "|| true": a missing variable is normal (production has no override) and must not trip set -e.
  url=$(grep -E '^APP_DATABASE_URL_UNPOOLED=' "$TMP/env" | head -1 | cut -d= -f2- | sed -e 's/^"//' -e 's/"$//' || true)
  [[ -n "$url" ]] || url=$(grep -E '^DATABASE_URL_UNPOOLED=' "$TMP/env" | head -1 | cut -d= -f2- | sed -e 's/^"//' -e 's/"$//' || true)
  rm -f "$TMP/env"
  [[ "$url" == postgres* ]] || { echo "DATABASE_URL_UNPOOLED tidak ditemukan di env Vercel $1." >&2; exit 1; }
  printf '%s' "$url" > "$TMP/url"
  aws --profile "$PROFILE" --region "$REGION" secretsmanager put-secret-value \
    --secret-id "taxplus/db-backup/$2" --secret-string "file://$TMP/url" >/dev/null
  rm -f "$TMP/url"
  echo "Secret taxplus/db-backup/$2 diperbarui dari Vercel $1."
}

copy production prod
copy preview dev

# Resend API key for the HTML backup emails.
vercel env pull "$TMP/env" --environment=production --yes >/dev/null
key=$(grep -E '^RESEND_API_KEY=' "$TMP/env" | head -1 | cut -d= -f2- | sed -e 's/^"//' -e 's/"$//' || true)
rm -f "$TMP/env"
[[ -n "$key" ]] || { echo "RESEND_API_KEY tidak ditemukan di env Vercel production." >&2; exit 1; }
printf '%s' "$key" > "$TMP/key"
aws --profile "$PROFILE" --region "$REGION" secretsmanager put-secret-value \
  --secret-id taxplus/db-backup/resend --secret-string "file://$TMP/key" >/dev/null
echo "Secret taxplus/db-backup/resend diperbarui dari Vercel production."
