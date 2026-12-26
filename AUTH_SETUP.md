# JuanTools backend authentication foundation

This adds server-side Supabase email/password authentication. It does **not** add login UI, data syncing, or cloud copies of existing localStorage/IndexedDB data. Existing app data and `api/generate.ts` are left unchanged.

## 1. Supabase setup

1. Create a project at https://supabase.com/dashboard.
2. Open **Project Settings → API** (or **Data API / API Keys**, depending on the dashboard version).
3. Copy the project URL and the **publishable/anon key**. Do not use the `service_role` or secret key.
4. In **Authentication → Providers → Email**, enable Email. Decide whether to require email confirmation. If confirmation is enabled, signup returns `needsEmailConfirmation: true` and does not create an authenticated cookie until the user logs in after confirming.
5. Open **SQL Editor**, run `supabase/migrations/001_create_profiles.sql`.

The migration creates `public.profiles`, an automatic profile-creation trigger, and owner-only RLS policies. It stores only a display name and timestamps; passwords and auth tokens stay in Supabase Auth / HttpOnly cookies.

## 2. Environment variables

Add these server-side variables to `.env.local` for local development and to **Vercel → Project → Settings → Environment Variables** for Preview/Production as needed:

```dotenv
SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
SUPABASE_ANON_KEY=YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY
```

`.env.local` is ignored by Git. Never prefix these with `VITE_`; never add a service-role key. The existing AI variables remain as they were.

## 3. Local testing

Start the app using the local API config (not the default Vite config):

```bash
npm install
npm run dev -- --config vite.local.config.ts --host 0.0.0.0
```

Use `http://localhost:5173` in the same device/browser where possible. The local adapter calls the same `api/auth/*.ts` handlers as Vercel. Requests must include a same-origin `Origin` header for POST requests. Secure cookies are always enabled; modern browsers treat localhost as a trustworthy development origin. For LAN testing by phone IP, use local HTTPS if the browser rejects Secure cookies.

### Signup

```bash
curl -i -X POST http://localhost:5173/api/auth/signup \
  -H 'Origin: http://localhost:5173' \
  -H 'Content-Type: application/json' \
  -c cookies.txt \
  --data '{"email":"you@example.com","password":"ChooseA-Strong-Password-123","displayName":"Juan"}'
```

If email confirmation is disabled, the response sets HttpOnly cookies. If enabled, confirm the email, then log in.

### Login

```bash
curl -i -X POST http://localhost:5173/api/auth/login \
  -H 'Origin: http://localhost:5173' \
  -H 'Content-Type: application/json' \
  -c cookies.txt -b cookies.txt \
  --data '{"email":"you@example.com","password":"ChooseA-Strong-Password-123"}'
```

### Current user

```bash
curl -i http://localhost:5173/api/auth/me -b cookies.txt
```

### Refresh session

```bash
curl -i -X POST http://localhost:5173/api/auth/refresh \
  -H 'Origin: http://localhost:5173' -b cookies.txt -c cookies.txt
```

### Logout

```bash
curl -i -X POST http://localhost:5173/api/auth/logout \
  -H 'Origin: http://localhost:5173' -b cookies.txt -c cookies.txt
```

Note: curl versions may not resend Secure cookies over plain HTTP. Browser testing on `localhost` or HTTPS is the reliable way to verify cookie behavior. Do not disable Secure cookies to make an HTTP-only test pass.

## 4. Vercel deployment

1. Add `SUPABASE_URL` and `SUPABASE_ANON_KEY` to the Vercel project for the environments you deploy.
2. Redeploy so the functions receive the variables.
3. Test the same routes against your deployed domain, replacing the URL and Origin in the curl examples.
4. Check that responses include `HttpOnly; Secure; SameSite=Lax; Path=/` cookies and that `/api/auth/me` returns only the signed-in user's public account fields.

## 5. Endpoints

| Method | Path | Purpose |
|---|---|---|
| POST | `/api/auth/signup` | Create Supabase Auth user; optionally create session cookies |
| POST | `/api/auth/login` | Verify email/password and set session cookies |
| POST | `/api/auth/logout` | Revoke the current Supabase session when possible and always clear cookies |
| GET | `/api/auth/me` | Return the current authenticated user |
| POST | `/api/auth/refresh` | Rotate the refresh token and renew cookies |

All auth routes require same-origin requests. Request bodies are JSON and limited to 8 KB. Auth cookies are `HttpOnly`, `Secure`, `SameSite=Lax`, `Path=/`, and use the `__Host-` prefix. The service-role key is not used anywhere in this implementation.

## 6. Type check and build

```bash
npx tsc --noEmit -p api.tsconfig.json
npm run build
```

The separate API TypeScript config exists because the existing root `tsconfig.json` intentionally checks only `src/`.

## 7. Current limitations

- No login/signup UI has been added.
- No localStorage or IndexedDB data is uploaded, merged, or deleted.
- No cross-device progress sync is implemented yet.
- Profile data is limited to `display_name`; future app data should be added through separate user-owned tables with RLS.
- Supabase and Vercel free-tier quotas and policies apply; free usage is not unlimited or guaranteed permanent.

## 8. Email codes at device check (para sa gagawing UI)

Env: `DEVICE_SECRET` (32+ random characters). SQL: `002_auth_throttle.sql`.

- `POST /api/auth/signup` {email,password,displayName?} → `needsCode: "signup"`
- `POST /api/auth/login` {email,password} → session, o `needsCode: "device"` / `"signup"` (kung signup, mag-resend)
- `POST /api/auth/code` {action:"verify", type:"signup"|"device"|"recovery", email, code, password? (recovery)}
- `POST /api/auth/code` {action:"resend", type, email}
- `POST /api/auth/code` {action:"forgot", email}

## 9. Sync at AI limit

- `GET /api/sync` → {data, version}; `PUT /api/sync` {data: base64(gzip(JSON)), version} → {version}, o 409 kung luma, 401 kung kailangang mag-refresh.
- AI limit kada araw (requests): 60 bawat account, 25 bawat IP ng guest, 500 sa buong app. Nasa `api/_lib/limit.ts`.
