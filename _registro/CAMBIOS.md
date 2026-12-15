# Registro de cambios · boda-web

## 2026-12-15 — Construir — Backlog de ideas + esbozos (calendario, cuestionario de viaje)
- Pedido: "ideas que no tienen que ser ahora pero para no olvidarme, si podes ir ya esbozando cosas hacelo, y lo que queda pendiente anda anotandolo como pendientes"
- Antes: 84427bd · Después: de8a585
- Archivos: docs/BACKLOG.md (nuevo), src/lib/calendar.ts (nuevo), src/data/trip-quiz.ts (nuevo), tests/calendar.test.ts, tests/trip-quiz.test.ts
- Por qué: dejar registradas las ideas y adelantar las piezas que no dependen de decisiones. Todavía no están conectadas a ninguna página.
- Verificado: 36 tests OK.
- Deshacer todo: `git revert --no-edit 84427bd..de8a585`

## 2026-12-15 20:10 — Construir — Estructura completa + diseño «tablero de salidas»
- Pedido: "para la web quiero que compremos un dominio, hacer una web en serio, con buena seguridad y demas, quiero que avances con la estructura … y crees algun diseno de como la harias"
- Antes: 24e942d · Después: 5947a50 (commits: 6844f33, 30a6c59, 0e40a97, 5947a50)
- Archivos: DESIGN.md, astro.config.mjs, src/** (páginas en 4 idiomas, layout, componentes, cliente RSVP), functions/** (API), db/schema.sql, scripts/gen-codes.ts, public/_headers, wrangler.toml, tests/**, README.md
- Por qué: pasar de Apps Script + Google Sheet a Cloudflare Pages + D1 (UE) + Turnstile para tener seguridad real (sesión firmada, límite de intentos por IP, datos sensibles fuera del HTML, CSP estricta).
- Verificado: 26 tests OK; build sin avisos; flujo RSVP completo con wrangler pages dev + D1 local (código correcto/incorrecto, Origin ajeno 403, cookie falsificada 401, persona ajena 422, bloqueo 429 tras 8 fallos); capturas a 375, 768 y 1440 px; ș/ț correctos en Gloock y Source Sans 3.
- Deshacer todo: `git revert --no-edit 24e942d..5947a50`
- Deshacer un archivo: `git checkout 24e942d -- <ruta>` y commit
