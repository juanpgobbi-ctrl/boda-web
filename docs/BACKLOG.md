# Backlog · wedding site

Ideas from Juan (15.12.2026). None of these is urgent, so each one has a status and a sketch.
Status: 🟢 sketched in code · 🟡 design decided, not built · ⚪ needs a decision.

## Guiding principle: no wall of information
The site guides guests one step at a time instead of showing everything at once.
- The home page has one action: "Reply to the invitation". Everything else comes after.
- After a guest replies, the confirmation screen shows the **next step** for them only:
  add to calendar → "Coming from far away?" (trip quiz) → where to stay.
- Long pages (travel, explore) open by answering questions first, with the full detail folded underneath.
- The menu keeps at most 5 items. FAQ, privacy and explore move to the footer.

## 1. Add the event to your calendar · 🟢
- `src/lib/calendar.ts` builds an `.ics` file (Apple, Outlook, any app) and a Google Calendar link per event.
- After the reply is saved, the screen shows "Add to calendar" for each event the person **said yes** to.
- Waiting on: the date (`WEDDING.date`) and the exact times. The button stays hidden until both exist.
- The `.ics` is generated in the browser, so no address leaves the server unless the guest is signed in.

## 2. Access: personal link + code · ✅ built 15.12.2026 (revised the same evening)
Juan: each guest gets a unique personal link, sees the site in the language we chose with a short personal note;
the invitation code is needed only to save or change the reply; the card has link, code and a QR with everything
preloaded. Built: `/i/<token>`, derived code, view/edit session, admin page, printable A6 card with QR.
- Turnstile removed (no code entry without the link any more; failed attempts are still rate-limited).
- Optional later: email sign-in link (needs 4). Not needed.

## 3. Plus-one and children · ✅ built
- Invitations are **individual** (may carry a +1) or **for a couple** (each confirms on their own) — Juan, 15.12.2026.
- **Children: every invitation, unlimited**, guests add them by name, age optional (Juan, 15.12.2026: "son todos amigos").
- Admin: saving an invitation produces link + code + card image (QR) to send by WhatsApp; the list shows yes/no and
  menu per person. Card design still to be done (layout in `src/scripts/card-image.ts`).
- We see every addition in the admin list (marked ✚).

> 25.12.2026: sections 2, 4 and 6 changed. No codes any more; two QR codes; the reply is sent in parts, each one once,
> and we reopen them; every part is emailed to us (built, needs the Brevo account and the mail address). See README.

## 4. Email to us on each reply + list of confirmed guests · 🟡
- On every saved reply, the API sends Juan and Andreea a short email: household, who comes to what,
  changes since the last reply.
- Provider: an EU-friendly transactional email service with a free tier (to choose when we go live).
  The API key is a Cloudflare secret, never in the repo.
- The list of confirmed guests is the admin page (✅ built: list, replies, Excel export with filters and a Summary sheet, CSV, behind Cloudflare Access).
  Optional: a weekly summary email instead of one per reply.

## 5. "Before or after the wedding" planner · ✅ built 15.12.2026
- Page `explore`: four questions open one after the other (from where → how many days → how far → what
  they enjoy). Where they travel from preselects days and distance (Germany → a week in Romania, Spain →
  Eastern Europe, Argentina → 2+ weeks across Europe, Romania → around Timișoara); everything stays editable.
- Data in `src/data/explore.ts`: 39 places in four rings (Timișoara and around, Romania, Eastern Europe,
  all of Europe) tagged cities / nature / beach, and 8 sample routes. Texts in 4 languages.
- Answers live in the URL, so a result can be shared. Without JavaScript everything is listed.
- Pending before publishing: re-check travel times and TSR flights in spring 2028 (Wizz routes change),
  and whether the Transfăgărășan opens before the wedding that year. Photos per place: later, if any.

## 6. Reply early, extras later · ✅ approved by Juan and built 15.12.2026
- Two deadlines instead of one:
  - `RSVP_DEADLINE` (e.g. 15.04.2028): coming to the wedding yes/no, menu, children, +1.
  - `EXTRAS_DEADLINE` (e.g. 25.05.2028): Friday welcome, Sunday lunch, Saturday shuttle, arrival/departure.
- After the first deadline the wedding part is read-only; the extras stay editable until the second.
- A reminder email about the extras ~4 weeks before (needs 4).
- Built: `currentPhase()` in Timișoara time, form locks per phase, tests. Still to do: the reminder email.

## 7. Getting from the airport, trains and buses · 🟡
- The travel page asks "Where are you coming from?" (Timișoara airport, Belgrade, Budapest, Bucharest,
  by train, by car) and shows only that route: options, time, rough price, how to book.
- Data to collect and verify before publishing: airport bus/taxi/ride apps in Timișoara, shuttle options
  from Belgrade and Budapest, train connections. Verified sources only.

## 8. Getting around Timișoara and Romania, and money · 🟢 idea (16.12.2026)
- **In Timișoara:** trams, buses and the Bega waterbus (STPT), how to pay (contactless card on board or
  the app, if that is still how it works in 2028), taxis and ride apps (Bolt, Uber), bikes and scooters,
  what is walkable from the old town. Venue and hotels → how to get there without a car.
- **Romania basics:** trains (CFR Călători, slow but cheap; book on the CFR site or app), long-distance
  buses, hiring a car (vignette "rovinietă" for national roads, driving style, winter tyres not an
  issue in June), domestic flights from TSR. Short, practical, no tourist-office tone.
- **Money:** Romania uses the leu (RON), not the euro. Cards work almost everywhere; carry a little cash
  for markets and small places. Avoid exchange booths at the airport and "dynamic currency conversion"
  at card terminals and ATMs (always pay in lei). Euronet ATMs charge high fees.
- **Converter lei ↔ EUR ↔ USD ↔ ARS:** a small calculator with a live rate, never a fixed number
  written in the text (the peso moves too fast; for ARS show which rate is used, e.g. official or
  card/"tarjeta"). Source to decide: ECB reference rates (free, daily, EUR base, no ARS) plus another
  source for ARS. Show the date of the rate.
- Where: one page "Getting around & money" linked from travel, or a block inside the travel page.
- Waiting on: checking each fact closer to 2028 (transport apps and fares change), choosing the rate
  source for ARS.

## Also pending (from before)
- Buy the domain (later, decided 15.12.2026). Candidates: juanandreea.com, andreeajuan.com.
- Cloudflare account, D1 in the EU, Turnstile, go live (see README).
- Verify the kilometres to the alternative airports on the travel page.
