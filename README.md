# Juan & Andreea · wedding site

Astro (static) + Cloudflare Pages Functions + D1 (EU) + Cloudflare Access for the admin. Four languages: en, es, ro, de.
See `DESIGN.md` for the wedding invitation layout, palette and typography.

## How guests get in
The invitation card carries **two QR codes** and no codes to type:
1. **The website**: the same for everyone, opens any time.
2. **To confirm**: personal link `/i/<id>-<signature>` (HMAC from `LINK_SECRET`, the invitation id and its link
   version; nothing secret is stored). It opens their reply in the language we chose, greeted by name.

The reply has **parts**: wedding, Friday, Sunday, trip. Each one is sent **once**, after a review step, and is then
read-only. The wedding goes first (people, menus, +1, children); the others open afterwards and can wait until the
guest knows how they travel. The QR code never expires: only the parts are used up. To change something they write
to us and we press **Reopen** in the admin page (works after the deadline too; their answers stay filled in).
The lock is the primary key of `reply_parts`, inserted in the same transaction as the answers.

Every part sent goes to us by email (`functions/_lib/mail.ts`, Brevo). The answer is saved first, so a failed email
loses nothing; the admin page shows which emails did not go out.
"New link" in the admin page invalidates the old link and every session opened with it.

## What is public and what is not
- Public static pages: home, weekend (without exact addresses), getting there, stay, explore, FAQ, privacy.
- Only with the personal link (served by `/api/*`, never in the HTML): the invitation and reply, exact event
  addresses (`EVENT_DETAILS` secret) and gift bank details (`GIFT_*` secrets).
  For the travel page, set `EVENT_DETAILS.wedding` in the secret JSON with `place`, `address`, an HTTPS `map` URL and a `directions` object with `en`, `es`, `ro`, `de` instructions from central Timișoara. Leave it unset until confirmed.
- Guest data lives only in D1, never in the repository.

## Admin (`/admin/`)
Create and edit invitations. Saving a new one opens it ready to send: both links and the card as an image with the two
QR codes. The list shows yes/no and menu per person, and which parts are sent or waiting. Excel and CSV export.
The card layout lives in `src/scripts/card-image.ts`.
Protected twice: Cloudflare Access in front of `/admin*` and `/api/admin*` (email one-time code), and every
request checks the Access JWT (`ACCESS_TEAM`, `ACCESS_AUD`) and that the email is in `ADMIN_EMAILS`.

## Security
Signed `__Host-` session cookie (HttpOnly, Secure, SameSite=Strict, HMAC-SHA256, link version),
Origin check on every POST, 8 failed link attempts per 15 min per hashed IP, server-side validation (two
deadlines: `RSVP_DEADLINE` for the wedding part, `EXTRAS_DEADLINE` for the others; unique
indexes against double submits), strict CSP (hashes, no third parties), HSTS, no-referrer, noindex, no analytics.

## Develop
```
npm install
cp .dev.vars.example .dev.vars      # fill the random secrets; ADMIN_DEV=true opens /admin/ on localhost only
npm run db:init                     # local D1 schema
npm run cf:dev                      # http://127.0.0.1:8788 — admin at /admin/
npm test
```
Double-click shortcuts: `abrir-web-local.cmd` opens the full site on this computer;
`publicar-web.cmd` shows what changed, asks, runs tests and build, then commits and pushes.

## Private preview (GitHub Pages)
https://juanpgobbi-ctrl.github.io/boda-web/ — only for Juan and Andreea, not indexed. Built by
`.github/workflows/pages.yml` on every push to `master`, with `SITE_BASE=/boda-web/` and without `/admin/`.
Replies, personal links and admin need Cloudflare and do not work there.

## Go live (Juan's steps)
1. Buy the domain at Cloudflare Registrar, create the Cloudflare account.
2. `npx wrangler d1 create boda-rsvp --jurisdiction eu` → put the id in `wrangler.toml`, run the schema with `--remote`.
3. Zero Trust → Access → add a self-hosted application for `<domain>/admin` and `<domain>/api/admin`, policy: the two
   of us by email. Note the team name and the application's AUD tag.
4. `npx wrangler pages secret put` for SESSION_SECRET, LINK_SECRET, IP_SALT, ACCESS_TEAM, ACCESS_AUD, ADMIN_EMAILS,
   GIFT_*, EVENT_DETAILS, BREVO_API_KEY, MAIL_FROM (address verified in Brevo), MAIL_TO, and `PUBLIC_ORIGIN=https://<domain>`. Never set ADMIN_DEV in production.
   **No card is sent before the domain is live and PUBLIC_ORIGIN is set; never change LINK_SECRET after sending them.**
5. Connect the repo to Cloudflare Pages (build `npm run build`, output `dist`), add the custom domain.
6. Set `site` in `astro.config.mjs` to the domain.
