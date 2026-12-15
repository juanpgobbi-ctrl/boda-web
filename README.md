# Juan & Andreea · wedding site

Astro (static) + Cloudflare Pages Functions + D1 (EU) + Turnstile. Four languages: en, es, ro, de.
Design: see `DESIGN.md` (the departures board).

## What is public and what is not
- Public static pages: home, weekend (without exact addresses), getting there, stay, explore, FAQ, privacy.
- Behind the invitation code (served by `/api/*`, never in the HTML): the household's invitation and reply,
  exact event addresses (`EVENT_DETAILS` secret) and gift bank details (`GIFT_*` secrets).
- Guest list and codes live only in D1 and in `data/private/` (git-ignored). Codes are stored as peppered SHA-256.

## Security
Signed `__Host-` session cookie (HttpOnly, Secure, SameSite=Strict, HMAC-SHA256), Origin check on every POST,
Turnstile + 8 failed attempts per 15 min per hashed IP, server-side validation (only the household's own people,
seat caps, deadline), strict CSP (hashes, Turnstile the only third party), HSTS, no-referrer, noindex, no
analytics. **Not built yet:** the admin area (answers table, CSV export) behind Cloudflare Access; until then
replies are read with `npx wrangler d1 execute boda-rsvp --remote --command "SELECT ..."`.

## Develop
```
npm install
cp .dev.vars.example .dev.vars      # fill the random secrets
# .env (git-ignored) holds PUBLIC_TURNSTILE_SITE_KEY=1x00000000000000000000AA (test key); the build fails without it
npm run db:init                     # local D1 schema
CODE_PEPPER=... npm run codes -- data/households.example.csv
npx wrangler d1 execute boda-rsvp --local --file=data/private/import.sql
npm run cf:dev                      # http://127.0.0.1:8788
npm test
```

## Go live (Juan's steps)
1. Buy the domain at Cloudflare Registrar, create the Cloudflare account.
2. `npx wrangler d1 create boda-rsvp --jurisdiction eu` → put the id in `wrangler.toml`, run the schema with `--remote`.
3. Create a Turnstile widget for the domain → site key in `PUBLIC_TURNSTILE_SITE_KEY` (build env), secret as `TURNSTILE_SECRET`.
4. `npx wrangler pages secret put` for SESSION_SECRET, CODE_PEPPER, IP_SALT, TURNSTILE_SECRET, GIFT_*, EVENT_DETAILS.
5. Connect the repo to Cloudflare Pages (build `npm run build`, output `dist`), add the custom domain.
6. Set `site` in `astro.config.mjs` to the domain.
