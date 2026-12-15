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

## Do / Don't
Do: real content, `class="todo"` for unknowns, one ornament per page, reduced-motion variants.
Don't: cream+terracotta, script fonts, three icon cards, gradients, emojis as icons, invented facts.
Motion: one signature — board letters settle (opacity/transform, 600 ms) on first view only.
