# Security Review Report

## Status

The five findings reported in the security review have been addressed in source code or database configuration.

## Findings

| Finding | Status | Result |
|---|---|---|
| Payment verification ownership and payment binding | Fixed | Payment functions require authenticated users, verify order ownership, bind callbacks and references to the order, and validate gateway status and amount. |
| Payment creation access and callback control | Fixed | The Edge Function verifies JWT ownership, rejects caller callback URLs, generates callbacks server-side, and rate-limits requests. |
| Public execution of unpaid-order expiration | Fixed | Anonymous and authenticated execution was revoked and service-role-only execution was granted. |
| Secrets in public site settings | Fixed | Public settings trigger strips secret fields; integration secrets are stored separately and require admin RLS access. |
| Browser-side phone OTP | Mitigated | Browser OTP was removed and checkout is blocked while server-side OTP is unconfigured. |

## Additional hardening

- Password fields require at least 12 characters.
- Supabase PKCE authentication was enabled.
- Server-side order validation and price calculation remain authoritative in `place_order`.
- Public settings and storage secrets are separated.
- Product image uploads are limited to 5 MB and image MIME types.
- Image signatures are checked before upload.
- Supabase Storage is restricted to JPEG, PNG, WebP, and GIF with a 5 MB limit.
- `SOURCEMAP=false` was enabled for production builds.
- HTTPS redirection, CSP, HSTS, frame protection, MIME sniffing protection, and other security headers were configured.
- React Router, Vite, Vitest, and the plugin were upgraded.

## Verification

- TypeScript typecheck passed.
- 14 Vitest tests passed.
- Production build passed.
- `npm audit` reports 0 vulnerabilities.
- Development server responds at `http://localhost:5173/`.

## Required external configuration

The following items require deployment-level configuration and credentials:

1. Set `SITE_URL` in both payment Edge Functions.
2. Set `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, and the payment-provider secret in Supabase secrets.
3. Deploy the updated SQL schema and both Edge Functions.
4. Configure a real server-side OTP provider and challenge verification edge functions.
5. Configure a production backup schedule and restoration tests.
6. Add deployment security scans and backup monitoring to CI/CD.
