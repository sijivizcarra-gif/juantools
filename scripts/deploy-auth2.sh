set -euo pipefail
cd ~/jt

echo "== 1. SQL =="
command -v psql >/dev/null || pkg install -y postgresql
read -rp "Session pooler string: " DB
read -rsp "Database password: " PGPASSWORD; echo
export PGPASSWORD
DB=$(printf '%s' "$DB" | sed 's/:\[[^]]*\]@/@/')
psql "$DB" -v ON_ERROR_STOP=1 -f supabase/migrations/002_auth_throttle.sql

echo "== 2. Email templates =="
read -rsp "Supabase access token: " TK; echo
TK="$TK" node <<'JS'
const mail = (title, note) => `<h2>${title}</h2><p>${note}</p><h1>{{ .Token }}</h1><p>Mag-e-expire ito sa loob ng 10 minuto. Huwag ibigay kanino man.</p>`;
fetch('https://api.supabase.com/v1/projects/jmuwuqmpefjoeuvirenm/config/auth', {
  method: 'PATCH',
  headers: { Authorization: `Bearer ${process.env.TK.trim()}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({
    mailer_otp_length: 6, mailer_otp_exp: 600, smtp_max_frequency: 60,
    mailer_subjects_confirmation: 'JuanTools: code para sa bagong account',
    mailer_templates_confirmation_content: mail('Welcome sa JuanTools!', 'Ilagay ang code na ito para matapos ang sign-up.'),
    mailer_subjects_magic_link: 'JuanTools: may login sa bagong device',
    mailer_templates_magic_link_content: mail('Bagong device', 'May nag-login sa account mo gamit ang password. Kung ikaw ito, ilagay ang code. Kung hindi, palitan agad ang password.'),
    mailer_subjects_recovery: 'JuanTools: code para sa password reset',
    mailer_templates_recovery_content: mail('Reset password', 'Ilagay ang code para makagawa ng bagong password.'),
  }),
}).then(async r => { if (!r.ok) { console.log(r.status, await r.text()); process.exit(1); } console.log('OK'); });
JS

echo "== 3. Secret =="
S=$(node -p 'require("crypto").randomBytes(32).toString("hex")')
printf '%s' "$S" | vercel env add DEVICE_SECRET production --force
touch .env.local; sed -i '/^DEVICE_SECRET=/d' .env.local
printf '\nDEVICE_SECRET=%s\n' "$S" >> .env.local

echo "== 4. GitHub at deploy =="
git add api/auth api/_lib supabase/migrations AUTH_SETUP.md vite.local.config.ts scripts/deploy-auth2.sh
git diff --cached --quiet || git commit -m "Add email codes, device check, password reset"
git push
vercel --prod
