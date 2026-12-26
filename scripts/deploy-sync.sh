set -euo pipefail
cd ~/jt
read -rp "Session pooler string: " DB
read -rsp "Database password: " PGPASSWORD; echo
export PGPASSWORD
DB=$(printf '%s' "$DB" | sed 's/:\[[^]]*\]@/@/')
psql "$DB" -v ON_ERROR_STOP=1 -f supabase/migrations/003_user_data.sql
git add api supabase/migrations src/lib/generate.ts src/pages/Recall.tsx AUTH_SETUP.md vite.local.config.ts scripts/deploy-sync.sh
git diff --cached --quiet || git commit -m "Add progress sync, replace access code with daily AI limit"
git push
vercel --prod
