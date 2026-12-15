# Juan & Andreea · wedding site

Astro (static) + Cloudflare Pages Functions + D1 (EU) + Cloudflare Access for the admin. Four languages: en, es, ro, de.
Design: see `DESIGN.md` (the departures board).

## How guests get in
- Every invitation has a **personal link** `/i/<id>-<signature>` and a **6-character code**. Both are derived
  with HMAC from `LINK_SECRET`, the invitation id and its link version, so nothing secret is stored and the
  admin page can show them again at any time.
- The printed card carries the QR code (= link **with** the code), the code itself and the short link.
- Link without code: the guest sees the site in the language we chose, greeted by name with our personal note,
  and their invitation. To **save** a reply they type the code once; the device then remembers it.
- QR code: everything preloaded, nothing to type.
- "New link and code" in the admin page invalidates the old link, code and every session opened with them.
- Each invitation is for **one person** (may bring a +1 if we allow it) or **a couple** (each of them confirms on their
  own). Guests add their children themselves, with name and age.

## What is public and what is not
- Public static pages: home, weekend (without exact addresses), getting there, stay, explore, FAQ, privacy.
- Only with the personal link (served by `/api/*`, never in the HTML): the invitation and reply, exact event
  addresses (`EVENT_DETAILS` secret) and gift bank details (`GIFT_*` secrets).
- Guest data lives only in D1, never in the repository.

## Admin (`/admin/`)
Create and edit invitations (name the guests see, first language, side, group, events, one person or a couple, +1,
children we already know, personal note, internal notes). Saving a new invitation opens it ready to send: the link
(code included), the code, and the card as an image (QR + code + short link `/c/<CODE>`) to share on WhatsApp,
download or print. The list shows, per person, yes/no and menu; the header counts menus. Excel export (one row per person, filters on every column, Summary sheet with counts); CSV too.
The card layout lives in `src/scripts/card-image.ts` (provisional design).
Protected twice: Cloudflare Access in front of `/admin*` and `/api/admin*` (email one-time code), and every
request checks the Access JWT (`ACCESS_TEAM`, `ACCESS_AUD`) and that the email is in `ADMIN_EMAILS`.

## Security
Signed `__Host-` session cookie (HttpOnly, Secure, SameSite=Strict, HMAC-SHA256, view/edit scope, link version),
Origin check on every POST, 8 failed link/code attempts per 15 min per hashed IP, server-side validation (two
deadlines: `RSVP_DEADLINE` for the wedding reply, `EXTRAS_DEADLINE` for welcome/lunch/shuttle/travel; unique
indexes against double submits), strict CSP (hashes, no third parties), HSTS, no-referrer, noindex, no analytics.

## Develop
```
npm install
cp .dev.vars.example .dev.vars      # fill the random secrets; ADMIN_DEV=true opens /admin/ on localhost only
npm run db:init                     # local D1 schema
npm run cf:dev                      # http://127.0.0.1:8788 — admin at /admin/
npm test
```

## Go live (Juan's steps)
1. Buy the domain at Cloudflare Registrar, create the Cloudflare account.
2. `npx wrangler d1 create boda-rsvp --jurisdiction eu` → put the id in `wrangler.toml`, run the schema with `--remote`.
3. Zero Trust → Access → add a self-hosted application for `<domain>/admin` and `<domain>/api/admin`, policy: the two
   of us by email. Note the team name and the application's AUD tag.
4. `npx wrangler pages secret put` for SESSION_SECRET, LINK_SECRET, IP_SALT, ACCESS_TEAM, ACCESS_AUD, ADMIN_EMAILS,
   GIFT_*, EVENT_DETAILS, and `PUBLIC_ORIGIN=https://<domain>`. Never set ADMIN_DEV in production.
   **No card is sent before the domain is live and PUBLIC_ORIGIN is set; never change LINK_SECRET after sending them.**
5. Connect the repo to Cloudflare Pages (build `npm run build`, output `dist`), add the custom domain.
6. Set `site` in `astro.config.mjs` to the domain.
