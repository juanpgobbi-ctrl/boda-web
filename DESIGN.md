---
name: Juan & Andreea — Timișoara 2028
colors:
  steel: "#94A5B3"     # Cool Steel for the programme strip and dividers
  bg: "#E2DCD0"        # Bone: the page
  olive: "#71713B"     # Dusty Olive: small details only
  blue: "#465B6E"      # darker steel: titles, main button, links (5:1 on bone)
  surface: "#EBE6DC"
  paper: "#FBF9F4"
  ink: "#232B33"
  muted: "#505A63"
  error: "#8A2F1B"     # form errors only
typography:
  poster: "Chonburi"       # headline, date and section titles
  display: "Gloock"        # programme and secondary labels
  hand: "Oooh Baby"        # only Juan + Andreea, large
  text: "Source Sans 3"    # everything else
---

# DESIGN.md

## Invitation

The Lilac Manor reference chosen by Andreea on 28.12.2026 guides the layout.
Set the headline in short, tightly stacked lines on the left. Balance it with
a small bunch of grapes on the right. Place the couple in the centre and sign
their names just below the shoes. Group the month, city and date note at the
lower right, opposite the glasses. On phones this last row follows the names.

## Components

- `CoverCollage` keeps the original faces and clothes in colour. The SVG clips
  the original print and draws one close blue outline around the couple.
  Leave the rest of the cover unframed. See `src/assets/photos/LEEME.md`.
- `PrintDetail` draws the grapes and glasses. `Sketch` illustrates the programme and envelope.
- `Album` shows any additional photos in black and white.
- `PageHead` pairs the interior heading with a short olive underline.
- `Base` keeps the language links and RSVP visible above the content on every guest page.

## Rules

- Use olive only for small marks like the plus sign, leaf and underline.
- Use one straight steel strip for the programme. Keep guide lists separated by thin rules.
- Reserve handwriting for Juan + Andreea. Set paragraphs and navigation in Source Sans 3.
- Check Romanian ă â î ș ț and their capitals. Keep facts consistent across the four languages.
- Keep styles in stylesheets to respect the site's content security policy.
