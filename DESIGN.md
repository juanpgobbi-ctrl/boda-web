---
name: Juan & Andreea — Timișoara 2028
colors:
  steel: "#94A5B3"     # Cool Steel: colour fields, photo frame. Never text on bone (1.9:1)
  bg: "#E2DCD0"        # Bone: the page
  olive: "#71713B"     # Dusty Olive: small details only
  blue: "#465B6E"      # darker steel: titles, main button, links (5:1 on bone)
  surface: "#EBE6DC"
  paper: "#FBF9F4"
  ink: "#232B33"
  muted: "#505A63"
  error: "#8A2F1B"     # form errors only
typography:
  display: "Gloock"        # titles and dates
  hand: "Oooh Baby"        # only Juan + Andreea, large
  text: "Source Sans 3"    # everything else
---

# DESIGN.md

Replaces the "departures board" design (last version: commit 9f6377e). Direction chosen by Juan on 25.12.2026
from Pinterest references.

## Idea
A retro wedding announcement: black-and-white photos, a wavy hand-drawn line that ignores the photo's edge,
and one column of short facts. Blue leads; green appears only in small details. Few ornaments, moderate type sizes, a lot of space
(Juan, 25.12.2026: less green, less flashy, more minimalist).

## Where each thing comes from
- **Palette**: Cool Steel, Dusty Olive, Bone.
- **Style** (colour references): wavy frame, moderate retro serif title, handwritten names.
- **Structure** (black-and-white references): title, single 4:5 photo, names overlapping its lower edge, date and place, one button.
- **Air** (Juan, 25.12.2026, plus current guides on wedding sites and minimalism): one strong photo, one colour field,
  one button per screen, plain lists instead of icon columns, no text that another page already says.

## Components
- `Photo`: photo slot, turned black and white by CSS, optional wavy `frame`.
- `Scene`: fallback while a slot is empty. `Doodle`: the short olive underline of page titles.
- Reply parts (`rsvp.astro`): rows that open in place; form, review, read-only summary.
- `PageHead`: title of inner pages.
- Photos: `src/assets/photos/LEEME.md`. Wavy geometry: `src/lib/wavy.ts`.

## Rules
- Olive never for titles, buttons or backgrounds: underline, `+`, arrows, clip. No colour photos. No `style=""` attributes (the CSP blocks them).
- One wavy frame in the whole site: the cover photo. One steel field per page at most, straight edges.
- On phones the menu is behind the word "Menu", but "Confirm" always stays visible. Handwriting only for Juan + Andreea, never for greetings or information.
- Romanian ă â î ș ț must exist in any new font.
- Copy: information, not advertising. Same facts in the four languages.

## Pending
The supplied vintage cover is used with a non-destructive CSS treatment; replace it with a clean image if needed. Final review of the card (`src/scripts/card-image.ts`).
