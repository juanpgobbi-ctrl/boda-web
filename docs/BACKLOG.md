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

## 2. Access: one personal key per invitation · ✅ decided 15.12.2026, built
Juan: "que nadie pueda entrar y cambiar los datos de invitados ni que se agregue gente que no fue invitada".
- **Decision:** the personal code / link (`/rsvp/?c=CODE`) *is* the key. No separate user + password:
  it is already unique, printed on the card, and works as an easy password. Session cookie for 60 days.
- Guessing is not practical: ~594 million codes, Turnstile, 8 failed attempts per 15 min → blocked.
- The rest of the site is public; only the reply form, gift details and exact addresses need the code.
- Optional later: guest adds an email → sign-in by one-time link (needs 4). Not needed for security.

## 3. Plus-one and children · ✅ built 15.12.2026
- People we invite are fixed: guests cannot rename or remove them.
- `plus_one_allowed`: the guest may add **one** partner (name). `children_allowed`: **unlimited** children
  (Juan, 15.12.2026), each with name and age 0–17 — an age is required so the children list cannot be
  used to add adults. Technical ceiling of 30 only against scripted abuse.
- Double submits cannot duplicate people (unique indexes in D1).
- **Still trust-based:** a guest with children allowed could invent a child. That is why the admin list
  and the email on every reply (4) matter: we see who was added and can remove it.

## 4. Email to us on each reply + list of confirmed guests · 🟡
- On every saved reply, the API sends Juan and Andreea a short email: household, who comes to what,
  changes since the last reply.
- Provider: an EU-friendly transactional email service with a free tier (to choose when we go live).
  The API key is a Cloudflare secret, never in the repo.
- The list of confirmed guests is the admin page (planned): live table + CSV export, behind Cloudflare Access.
  Optional: a weekly summary email instead of one per reply.

## 5. "Coming from far away?" trip quiz · 🟢
- `src/data/trip-quiz.ts`: 5 questions (how long, from where, Europe before?, Eastern Europe/Romania
  before?, cities or nature) and a scoring of destinations.
- Recommendations favour places with **frequent transport between them**, so guests can adjust dates
  freely. Each destination has a `flexibility` score (how many daily connections).
- Waiting on: descriptions per destination in 4 languages, checking real connections (Rome2Rio) before
  publishing, and the page that shows the questions one at a time.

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

## Also pending (from before)
- Buy the domain (later, decided 15.12.2026). Candidates: juanandreea.com, andreeajuan.com.
- Cloudflare account, D1 in the EU, Turnstile, go live (see README).
- Admin page behind Cloudflare Access.
- Verify the kilometres to the alternative airports on the travel page.
