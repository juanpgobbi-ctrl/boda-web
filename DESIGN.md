---
name: Juan & Andreea — Timișoara 2028
colors:
  bg: "#F4F2EC"        # platform paper
  surface: "#E9E5DA"   # ticket stock / quiet panels
  ink: "#16233A"       # night-train blue (text, boards)
  muted: "#5A6372"     # secondary text (4.9:1 on bg)
  accent: "#A8324C"    # Timișoara rose — used sparingly (<5%)
  board-bg: "#16233A"  # departures board
  board-ink: "#F0B847" # amber flap letters (8.6:1 on board-bg)
  accent-hover: "#8E2840"
  paper: "#FFFFFF"     # form fields; bright text on the board
  field-line: "#8A8F99" # input borders (3.3:1 on paper)
  ok: "#1F6B46"        # saved confirmation (6.6:1 on bg)
  line: "#CFC9BB"      # hairlines on paper
  board-dim: "#9AA6B8" # secondary text on the board
  board-line: "#2C3B55" # row rules on the board
  focus: "#A8324C"
typography:
  display: "Gloock, Georgia, serif"          # names, page titles
  text: "'Source Sans 3', system-ui, sans-serif"  # body, UI, times (tabular-nums)
  scale: [0.875rem, 1.0625rem, 1.375rem, 2.25rem, clamp(3.25rem, 9vw, 7.5rem)]
spacing: 4px base — 4 8 12 16 24 32 48 72 112
radius: 0 for images and boards; 6px for inputs/buttons; tickets have notched corners
---

# DESIGN.md

## Overview — the idea

**On this site, the multilingual departures board of a European railway station becomes the structure.**
The weekend is a timetable, each guest holds a ticket (their RSVP code), and the four languages
live side by side the way they do on a platform sign: *Departures · Plecări · Salidas · Abfahrten*.

Why it belongs to this couple and nobody else: guests travel to Timișoara from three countries,
the couple met across languages, and the site is literally a travel guide (getting there, where to
stay, where to go next). The rose accent comes from Timișoara, *the city of roses* (Parcul Rozelor).

## Inventory (things that are ours)
Timișoara · Parcul Rozelor · the Bega canal · Piața Unirii façades · trams · Berlin · Argentina ·
four languages · the hora circle · nași · the ticket/code · June light · a long table on Sunday.

## Colors
Neutral paper background carries 80 % of the screen; ink blue for text and the board; amber only
inside the board; rose only for the primary action, focus ring and one ornament per page.

Every colour in code is one of these tokens. The impeccable detector flags `bg` as a "cream
palette": it is a deliberate platform-paper grey-beige paired with ink blue, not cream + terracotta.

## Tone of the copy
Information, not advertising. Say what, when, where and what to do; no slogans, no superlatives,
no "we would love you to…". Short sentences, the same facts in all four languages.

## Typography
Gloock (display, single weight) for names and page titles, tight tracking (-0.02em), line-height 1.
Source Sans 3 for everything else, 17–18 px body, 1.55 line-height, `tabular-nums` for all times.
Both self-hosted (no Google Fonts requests). Romanian ș/ț use comma-below, covered by latin-ext.

## Layout
Max text measure 65ch. Sections alternate: board (dark, full-bleed) / reading (paper, narrow) /
ticket (centered card). Never two identical layouts in a row.

## Components
- **Board**: dark full-bleed table; header row in 4 languages; rows = day · time · event · place.
- **Ticket**: RSVP card with notched corners, perforation line, code input in large letter-spaced type.
- **Stop list**: travel/explore destinations as a line with stations (dot + line), not cards.
- **Invitation card** (provisional): A6 landscape image (1480×1050) drawn on canvas in `src/scripts/card-image.ts` — dark stub with names, route and date; guest name in Gloock; QR in ink; code large and letter-spaced; short link `/c/<CODE>`. Same image for preview, WhatsApp, download and print. Final design pending.

## Do / Don't
Do: real content, `class="todo"` for unknowns, one ornament per page, reduced-motion variants.
Don't: side stripes (border-left accents), loose hex values, cream+terracotta, script fonts, three icon cards, gradients, emojis as icons, invented facts.
Motion: one signature — board letters settle (opacity/transform, 600 ms) on first view only.
