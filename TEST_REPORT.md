# ONETAPGEN — Test report

## Local checks actually executed during creation

- `node --experimental-strip-types --test tests/*.test.mjs` — **PASS: 8 tests / 8 passed**.
- Tested: 10,000 unique URL-safe QR IDs; 10,000 unique activation codes; 120-bit representation; normalization; keyed HMAC lookup; AES-256-GCM encrypt/decrypt and ciphertext tampering; HTTP/HTTPS URL acceptance; dangerous schemes/local network/embedded userinfo and self-redirect blocking; activation-session signature and expiry; and non-caching headers.

## Not executed / NOT claimed as passed

- TypeScript syntax/transpilation parse — **PASS: 30 source TypeScript/TSX files, zero syntax diagnostics** (does NOT replace a proper typecheck).
- `npm install`, `npm run typecheck`, `npm run build` — this environment cannot resolve `registry.npmjs.org`, so dependencies could not be downloaded and Next.js/TypeScript integration builds could not be verified.
- PostgreSQL migration — no Supabase project/database credentials were supplied.
- Administrator login, actual QR generation, PDF/PNG/ZIP rendering, public activation, atomic SQL race-condition tests, full redirect flow, concurrent requests, deployment and device scanning — require installed packages, a configured Supabase project, and a running app.

## Required prelaunch verification

1. `npm install`, `npm run typecheck`, `npm run build` complete without errors.
2. Apply SQL migration and create an allowed administrator through the Supabase dashboard.
3. Generate 1/100/500/1000 QR codes; verify uniqueness and recorded totals.
4. Export PNG, 1000-code ZIP, A4 PDF and CSV; inspect print alignment, matching labels and scan rate.
5. Public activation works once, then rejects code reuse.
6. Two simultaneous public activation attempts for the same code: exactly one succeeds (database atomic update).
7. Change an active destination multiple times; verify the original `/r/identifier` URL always resolves to the latest destination (302, `no-store`).
8. Disable/re-enable every eligible status; check the saved state is restored and consumed codes remain consumed.
9. Confirm public users and ordinary Supabase Auth users cannot call protected APIs or access private tables.
10. Test rate limits, malformed URLs, same-domain redirect loops, and logo reliability on actual phones/scanners.
11. Verify Vercel/HTTPS/domain behavior before printing physical cards.

## Known limitations of first version

- Generation and export capped at 1,000 codes per request, with no durable background queue.
- Brand logo is stored privately; QR customizations are applied at export time, not saved as per-code styles.
- User-entered HTTP/HTTPS external destinations are allowed by product design, and cannot be fully guaranteed safe by syntax validation alone.
- PDF sheets are fixed at 12 QR codes per A4 page; optional custom card-size templates are not included.
- First-party hosting/creation of Wi-Fi/email/SMS/etc. landing pages is not included; those are only category presets.
- No automated full-stack end-to-end tests were run in this environment.
