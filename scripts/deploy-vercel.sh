#!/usr/bin/env bash
#
# Deploy jfi-next to Vercel with the Neon Postgres database.
#
# Prerequisite: `vercel login` (once), and this repo pushed to GitHub.
# The project is linked to FaiqSr/JFI-next so every push auto-deploys.
#
# Usage:
#   bash scripts/deploy-vercel.sh
#
# Reads env values from .env.vercel.local (gitignored) and pushes them to the
# Vercel project for production, then triggers a production deployment.
set -euo pipefail

TEAM_SCOPE="${VERCEL_SCOPE:-faiqsrs-projects}"
PROJECT="jfi-next"
REPO="FaiqSr/JFI-next"
ENV_FILE=".env.vercel.local"

if [[ ! -f "$ENV_FILE" ]]; then
  echo "error: $ENV_FILE not found (holds DATABASE_URL + JWT secrets)." >&2
  exit 1
fi

echo "==> Checking Vercel auth"
vercel whoami >/dev/null || { echo "Run 'vercel login' first." >&2; exit 1; }

echo "==> Linking project '$PROJECT' to $REPO (scope: $TEAM_SCOPE)"
vercel link --yes --project "$PROJECT" --scope "$TEAM_SCOPE"

echo "==> Setting production environment variables"
# Each non-comment KEY=VALUE line becomes a Vercel env var (production).
while IFS= read -r line; do
  [[ -z "$line" || "$line" == \#* ]] && continue
  key="${line%%=*}"
  value="${line#*=}"
  printf '%s' "$value" | vercel env add "$key" production --force --scope "$TEAM_SCOPE" >/dev/null
  echo "    set $key"
done < "$ENV_FILE"

echo "==> Triggering production deployment"
vercel --prod --yes --scope "$TEAM_SCOPE"

echo "==> Done. Note the deployment URL above."
