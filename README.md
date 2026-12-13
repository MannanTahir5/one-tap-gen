# ONETAPGEN — One Tap. Endless Possibilities.

An administrator-only **dynamic QR generation and management** application. Every QR embeds a permanent ONETAPGEN `/r/<identifier>` URL; its destination lives in Supabase PostgreSQL and can be edited repeatedly without changing the printed code. Public activation requires both the QR identifier and its matching activation code.

**Not ecommerce. No customer accounts. No NFC.**

## Included features

- Email/password administrator login via Supabase Auth plus a private `admin_users` allowlist.
- Single generation and batch generation (1–1,000 codes **per request**, inserts in chunks of 100).
- Cryptographically random 6-character URL-safe QR IDs and 6-character activation codes (legacy QR ID and code lengths are also accepted).
- Scan-to-activate flow pre-fills the QR identifier; the owner enters its activation code to activate.
- Public re-verification with the same code lets QR owners change an active destination repeatedly using atomic PostgreSQL updates and signed, short-lived verification tokens.
- Secure code storage: keyed HMAC for lookup + AES-256-GCM encryption for administrator printing/export.
- Permanent non-cached 302 QR redirects; `generated`, `inactive`, `active`, `disabled` statuses.
- Admin search/filter, exact activation-code search, pagination, batch filtering, status changes, bulk activation, unlimited URL editing.
- Individual high-resolution PNG; bulk ZIP of PNGs; separate A4 QR-code and identifier/activation-code PDFs; administrator CSV export.
- Color customization with minimum 7:1 contrast, optional center logo stored in private Supabase Storage.
- Responsive public activation flow, admin dashboard, activation reports and branding settings.

## Folder layout

```text
src/app/                   Next.js App Router pages + secure Route Handlers
src/components/            Interactive dashboard components
src/lib/                   Crypto, Supabase, QR rendering, shared helpers
supabase/migrations/       PostgreSQL schema + atomic RPC functions + RLS
scripts/                   Secret generator and optional activation smoke test
tests/                     Core unit/security tests
.env.example               Environment template (no secrets)
TEST_REPORT.md             What has and has not been tested
```

## Windows setup (beginner-friendly)

### 1. Install the tools

Install **Node.js 22 LTS** from the official Node.js website and **Visual Studio Code**. Restart your terminal after installing Node. Verify in Windows PowerShell:

```powershell
node --version
npm --version
```

### 2. Extract and open the project

Extract `ONETAPGEN-project.zip`, open **Visual Studio Code** → **File → Open Folder** → choose `onetapgen-project`. In VS Code, choose **Terminal → New Terminal**. All commands below run in this terminal, inside the folder containing `package.json`.

### 3. Install dependencies

```powershell
npm install
```

This requires an internet connection. If it fails, check your network/Node installation. Do not run production with errors from `npm install` or `npm run build`.

### 4. Create a Supabase project

Create your own Supabase project. In Supabase project settings, find **Project URL**, **publishable/anon key**, and **service_role secret key**. The service role key must NEVER be used in frontend code or shared publicly.

In **Supabase → SQL Editor → New Query**, open `supabase/migrations/001_initial.sql`, paste its complete contents, and click **Run** once. This creates private tables, indexes, atomic functions, settings and a private logo Storage bucket.

> If you change the SQL migration later, use a new migration file instead of rerunning the initial migration against a live production project.
> Existing installations should run `supabase/migrations/002_update_qr_destination.sql` once to enable customer destination updates.

### 5. Create administrator through Supabase (no public signup)

In **Supabase → Authentication → Users**, securely add/invite your administrator using an email you control and a strong password, following the Supabase dashboard process. Ensure the email is verified or the invitation accepted before login. Turn off public user signup in Supabase Auth settings (dashboard wording may vary).

Then open **SQL Editor** and run the following, replacing the email with your actual administrator email:

```sql
insert into public.admin_users (user_id)
select id from auth.users where email = 'YOUR_ADMIN_EMAIL@example.com'
on conflict (user_id) do nothing;
```

Only users in `admin_users` may access admin features. Being an Auth user alone is NOT sufficient.

### 6. Configure `.env.local`

In the project folder, copy the template `.env.example` to `.env.local`:

```powershell
Copy-Item .env.example .env.local
```

Generate 2 strong independent keys in the terminal:

```powershell
node scripts/create-secrets.mjs
```

Open `.env.local` in VS Code and set:

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_ANON_OR_PUBLISHABLE_KEY
SUPABASE_SERVICE_ROLE_KEY=YOUR_PRIVATE_SERVER_SIDE_KEY
APP_BASE_URL=http://localhost:3000
ACTIVATION_HASH_KEY=PASTE_FIRST_GENERATED_KEY
ACTIVATION_ENCRYPTION_KEY=PASTE_SECOND_GENERATED_KEY
```

**Critical:** Do not change the last two keys after generating codes. Otherwise previously issued activation codes can no longer be verified or decrypted. Back up the keys securely. Never commit `.env.local` to Git or expose it online. The identifier/activation-code PDF contains claim credentials; store and distribute it securely.

### 7. Run locally

```powershell
npm run dev
```

Open `http://localhost:3000` in your browser. Admin login: `http://localhost:3000/admin/login`. Public activation: `http://localhost:3000/activate`.

### 8. First practical test

1. Log in to `/admin/login` with the administrator account you created in Supabase.
2. Open **Generate QR**; choose quantity **1**; click **Generate**.
3. Open **All QR Codes**, click **Details / Edit**, and copy the QR identifier and its activation code.
4. Open the permanent `/r/<identifier>` URL; it should take you to `/activate` with the identifier prefilled. Enter the activation code.
5. Enter `https://example.com` as the destination.
6. Open the QR's `/r/<identifier>` URL — it should return a redirect to `example.com`.
7. Return to **All QR Codes**, edit the active QR destination to a second HTTPS URL, save, and scan/open **the same permanent QR URL again**.
8. Check that the new destination opens, without generating a new QR.
9. Disable the QR and verify it shows a disabled status page. Re-enable and verify the original active destination is restored.
10. Open `/activate` with the same identifier and activation code to change the active destination again.

**WARNING:** When `APP_BASE_URL=http://localhost:3000`, generated QR codes only work on the local computer. Do not print or distribute final customer cards until the deployed production `APP_BASE_URL` is set to your actual public HTTPS domain. The database does not store the permanent URL; it is derived from `APP_BASE_URL`. Changing the domain later will break printed QR URLs unless you preserve redirects from the original domain.

## Testing commands

```powershell
npm run test:core
npm run typecheck
npm run build
```

Optional **destructive** live activation test (activates one fresh QR):

```powershell
$env:APP_BASE_URL='http://localhost:3000'
$env:TEST_QR_IDENTIFIER='PASTE-FRESH-QR-IDENTIFIER'
$env:TEST_ACTIVATION_CODE='PASTE-MATCHING-ACTIVATION-CODE'
$env:TEST_DESTINATION_URL='https://example.com'
node scripts/smoke-activation.mjs
```

This smoke script requires the app to be running and the database to be configured.

## Deployment on Vercel

1. Create a private Git repository containing the project **without `.env.local`**.
2. Import it into Vercel as a Next.js project.
3. Set all six values from `.env.local` in Vercel **Environment Variables** (use production HTTPS URL for `APP_BASE_URL`).
4. Do not put `SUPABASE_SERVICE_ROLE_KEY`, `ACTIVATION_HASH_KEY`, or `ACTIVATION_ENCRYPTION_KEY` into any variable prefixed with `NEXT_PUBLIC_`.
5. Set the Vercel production domain, such as `https://onetapgen.com`, and configure its DNS and HTTPS before generating printable QR codes.
6. In Supabase Auth configuration, add the deployed site URL and appropriate redirect URLs (if needed by your admin flow).
7. Deploy and run the same end-to-end checks on a newly generated QR before producing real cards.
8. Set deployment runtime and timeouts to allow batch requests (the export/generate handlers declare `maxDuration=60`; actual available duration depends on plan/runtime). For very large datasets use smaller batches to avoid timeouts.
9. Protect Supabase project access, enable backups, and monitor authentication/abuse. Rate limits depend on a trusted reverse proxy forwarding the real client IP; Vercel provides trusted edge headers, but configure this explicitly if self-hosting.

## Design decisions and restrictions

- **Permanent URL:** `APP_BASE_URL + '/r/' + qr_identifier`; use HTTP **302**, `Cache-Control: no-store`.
- **Activation and updates:** a matching QR identifier and activation code yield a signed session token (10-minute expiry). Activation is atomic and consumes the code; the same code can be re-verified to change an active QR's destination. Disabled records cannot be updated.
- **Status transitions:** Generated → Inactive when marked issued; Generated/Inactive → Active on valid activation; any non-disabled → Disabled with previous status preserved; Disabled → previous status on enable.
- **Admin activation:** Admin may set one destination for selected Generated/Inactive QR codes, which permanently consumes their activation codes.
- **Public URLs:** Only HTTP/HTTPS links with public domain names, without embedded credentials, are allowed. Wi-Fi, SMS, mailto:, tel: and plain text are category labels only: use a separate HTTPS landing page, not a static QR payload. No hosted content CMS is included.
- **QR print:** PDF sheets use 3 columns × 4 rows on A4 with labels. Codes have 4-module quiet zones. Custom QR colors must be high-contrast; logo compositing cannot be guaranteed to work with every camera, so scan-test physical samples before mass printing.
- **Bulk limits:** Up to 1,000 per generation request and up to 1,000 per export. For larger totals, run multiple batches. Generation is chunked and tracks partial failures; it is not a durable queue or background job system. For sustained high-volume production, move batch work to a managed queue/worker.
- **Search:** Full activation code search is exact-match by keyed HMAC; partial activation-code search is intentionally not available. Search by QR ID/destination supports substring matching.
- **Logo storage:** Uploaded logo is private Supabase Storage; only authorized server-side export routines fetch it. QR image exports are protected administrator routes.
- **Credential exports:** Identifier/activation-code PDFs and CSVs contain claim credentials. Only administrators can download them; store and distribute these files securely. The activation code is also required for future destination changes.
- **Application keys:** Do not rotate encryption or HMAC keys without a careful migration strategy; existing activations rely on them.
- **Open redirect risk:** ONETAPGEN intentionally redirects to administrator/customer-supplied public HTTPS URLs. Validation reduces unsafe schemes, but phishing/abuse is possible. Before a public launch, implement monitoring, takedown procedures and acceptable-use controls appropriate to your business.
- **DB rate limiter cleanup:** Periodically run `delete from public.public_rate_limits where window_start < now() - interval '2 days';` as a protected maintenance action; otherwise rate-limit rows grow over time.

## Typical troubleshooting

- **Cannot log in:** Verify the Supabase Auth user exists and is listed in `admin_users`. Check key settings.
- **Login succeeds but dashboard redirects:** The Auth user's UUID is not in the private `admin_users` table.
- **QR generates but activation fails:** Confirm you ran the migration (including RPC functions), set both secrets, and have not rotated them.
- **PDF download returns error:** Check server logs, confirm dependencies installed and `APP_BASE_URL` is a valid URL.
- **QR redirects to localhost:** The `.env.local` or Vercel `APP_BASE_URL` is wrong. Update it **before** printing.
- **Logo missing:** Check the private `onetapgen-brand` Storage bucket exists and upload the logo in Settings.
- **Large batch times out:** Try smaller batches (100–500), or deploy a separate background worker for high throughput.

## Production readiness

The project includes source code and unit tests, but **cannot be considered production-verified** until dependencies are installed, the application builds, a real Supabase project is configured, and the end-to-end checks are completed. Read `TEST_REPORT.md` for an honest record of what was tested in the creation environment.
