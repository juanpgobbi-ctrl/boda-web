## 2026-12-28 13:10 — Publicar — Botón publicar-web.cmd
- Pedido: "no hay una opcion que yo active el codigo cuando hago cambios?"
- Antes: f0a8332 · Después: ver git log (commits: f676aed y el de docs)
- Archivos: publicar-web.cmd, scripts/publish.ps1 (lista cambios, pide s/n, tests + build, commit, push), README.md
- Por qué: Juan prefirió publicar a mano en vez de una tarea cada 10 minutos (descartada, nunca se programó).
- Verificado: corrida con respuesta "n": lista los 6 archivos pendientes y cancela sin tocar nada.
- Deshacer: `git revert --no-edit f676aed`

## 2026-12-28 12:45 — Publicar — Vista previa en GitHub Pages (link oculto)
- Pedido: "la web la quiero en github pero solo para que la veamos nosotros, no le voy a pasar el link a nadie aun"
- Antes: 9f6377e · Después: fc9eca6 (commits: 5535e19 checkpoint de cambios previos, 2ed9b14, fc9eca6)
- Archivos: astro.config.mjs (SITE_URL/SITE_BASE opcionales), src/i18n/index.ts (withBase), src/layouts/Base.astro, src/pages/{index,404}.astro, .github/workflows/pages.yml, abrir-web-local.cmd
- Por qué: Juan eligió GitHub Pages con link oculto (repo público, noindex, sin admin). La versión de Cloudflare no cambia.
- Publicado: repo https://github.com/juanpgobbi-ctrl/boda-web · web https://juanpgobbi-ctrl.github.io/boda-web/ (entorno github-pages limitado a master).
- Verificado: workflow con 57 tests; /, /es/, /ro/, /es/explore/, /de/travel/ 200; /admin/ 404; portada y estilos cargan.
- No incluido: cambios ajenos sin commitear en src/i18n/*, src/data/explore.ts, src/pages/[lang]/travel.astro (tiempos de viaje).
- Deshacer todo: `git revert --no-edit 5535e19..fc9eca6` (y borrar el repo en GitHub si se quiere sacar la web)

## 2026-12-28 — Estilo retro minimalista
- Portada con una única imagen 4:5, anuncio vintage compartido por Juan, tratamiento monocromático y recorte no destructivo en CSS; marco acero y nombres a -6°.
- Paleta hueso, azul oscuro, acero e oliva de acento; títulos moderados, saludos sin manuscrita, secciones y listas de una columna.
- Se preservan navegación, idiomas, RSVP y fuentes locales. Sin cambios en la API ni en la base de datos.

# Registro de cambios · boda-web

## 2026-12-25 — Construir — Más aire, dos QR y confirmación por partes con aviso por mail
- Pedido: "ponerle más aire y hacerlo un poco más minimalista" · "que no se gaste por completo, sino que se pueda gastar por partes… confirmación a la boda, a la cena anterior, al desayuno siguiente" · "si quieren cambiar algo, que me tengan que mandar un mail. Yo se los puedo reabrir"
- Antes: 9f6377e (más el rediseño de abajo) · Después: sin commit todavía
- Diseño: portada con una foto, una franja azul y una lista; menú plegado en el celular; sin íconos ni recuadros
- Confirmación: functions/api/rsvp.ts, functions/_lib/{validate,parts,mail,link,open}.ts, functions/api/invitation.ts, functions/api/admin/reopen/[id].ts (nuevo), db/schema.sql (tablas reply_parts y reopened_parts), src/scripts/{rsvp,admin,card-image,guest-xlsx}.ts, src/pages/[lang]/rsvp.astro, src/i18n/*.ts
- Quitado: códigos de invitación (functions/c/, functions/_lib/code-format.ts)
- Verificado: 57 tests; flujo completo en local (crear, confirmar con pareja e hijo, reenvío 409, tres envíos a la vez = uno solo, reabrir, volver a enviar); los dos QR se leen. NO verificado: envío real de mail (falta la cuenta de Brevo)
- En local: correr `npm run db:init` para crear las tablas nuevas

## 2026-12-25 — Construir — Rediseño: paleta acero/hueso con detalles oliva, marcos ondulados, fotos en blanco y negro
- Pedido: "que edites el diseño basado en, primero, la paleta de colores… y después en el estilo… El estilo me gustan esas imágenes donde le marcan los bordes con color… La estructura me gusta de las primeras que aparecen en blanco y negro"
- Ajuste del mismo día: "tiene demasiado verde… quiero que esté más en azul… un poco más minimalista" → azul en títulos, botón, marco y pie; verde solo en detalles; menos adornos; vuelve Gloock
- Antes: 9f6377e · Después: sin commit todavía (cambios en la carpeta)
- Archivos nuevos: src/components/{Photo,Scene,Doodle,PageHead}.astro, src/lib/wavy.ts, src/data/photos.ts, src/assets/{fonts,wavy,photos}/
- Archivos cambiados: src/styles/global.css, src/layouts/Base.astro, src/pages/[lang]/*.astro, src/pages/404.astro, src/pages/admin/index.astro (colores), src/components/Gated.astro, src/scripts/card-image.ts (colores), src/i18n/*.ts (home.more), public/favicon.svg, DESIGN.md
- Sin uso desde ahora: src/components/Board.astro (se puede borrar)
- No se tocó: functions/, db/, lógica del RSVP, planificador ni admin
- Deshacer todo antes del commit: `git restore .` (los archivos nuevos quedan sin uso)

## 2026-12-16 — Construir — Idea: moverse por Timișoara y Rumania, y moneda
- Pedido: "sumar a las ideas, medios de transporte a usar en timisoara, basic informacion about rumania to get around, lei vs usd, vs euro, vs arg peso"
- Antes: 1ac40f7 · Después: (este commit)
- Archivos: docs/BACKLOG.md (nueva sección 8)
- Por qué: dejar anotado el contenido y la regla de no fijar tipos de cambio en el texto (conversor con cotización del día).
- Verificado: solo documentación.
- Deshacer todo: `git revert --no-edit 1ac40f7..HEAD`

## 2026-12-15 23:40 — Construir — Planificador «antes o después de la boda» y Excel de invitados
- Pedido: "la parte de que hacer y ver en los alrededores quiero que sea mas profunda… que se vaya abriendo segun opciones… al exportar la lista de invitados que sea en un excel, donde pueda ordenar asi veo cuantos vegetarianos, cuantos ninos"
- Antes: 53ee872 · Después: (este commit) (commits: 37af0ea)
- Archivos: src/data/explore.ts (nuevo), src/pages/[lang]/explore.astro, src/scripts/explore.ts (nuevo), src/i18n/*.ts (bloque explore), src/data/wedding.ts (sin DESTINATIONS), src/scripts/{xlsx,guest-xlsx}.ts (nuevos), src/scripts/admin.ts, src/pages/admin/index.astro, package.json (fflate 0.8.4), tests/xlsx.test.ts; git rm src/data/trip-quiz.ts y su test; README.md, docs/BACKLOG.md
- Por qué: cada invitado arma su viaje según de dónde viene y cuántos días tiene; el Excel permite filtrar y contar menús, niños y respuestas.
- Verificado: build OK, 52 tests; planificador en es/de/ro a 375 y 1440 px sin desborde ni errores de consola; estado restaurado desde la URL; Excel bajado del admin abierto con openpyxl y recalculado en LibreOffice (conteos correctos).
- Deshacer todo: `git revert --no-edit 53ee872..HEAD`
- Deshacer un archivo: `git checkout 53ee872 -- <ruta>` y commit

## 2026-12-15 23:15 — Construir — Admin de invitados, link personal, código para guardar, tarjeta con QR
- Pedido: "armar la pagina de admin donde cargamos los invitados, que cada invitado genere un link… que al elegir el invitado podamos preseleccionar en que idioma ven la web" · "dejar el codigo… para confirmar cualquier cambio… pero no para ver la web… con un qr" · "que se generen automaticamente las tarjetas… link, codigo y la tarjeta… para enviar por wpp… que en la lista figure si confirmaron o no y que tipo de menu" · "individuales o por pareja"
- Antes: 805825b · Después: (este commit) (commits: 0aa8a12, 43a4535)
- Archivos: functions/_lib/{link,code-format,open,access,admin,session,guard,http,validate}.ts, functions/i/[token].ts, functions/c/[code].ts, functions/admin/_middleware.ts, functions/api/admin/**, functions/api/{rsvp,invitation}.ts, functions/index.ts, db/schema.sql, src/pages/admin/index.astro, src/scripts/{admin,card-image,welcome,lang,rsvp}.ts, src/pages/[lang]/{index,rsvp}.astro, src/i18n/*.ts, astro.config.mjs, README.md, DESIGN.md, docs/BACKLOG.md, tests/
- Por qué: invitaciones personalizadas sin escribir códigos para mirar; el código protege los cambios; tarjeta lista para WhatsApp; Turnstile eliminado (ya no hay entrada por código suelto).
- Verificado: 53 tests; flujo local completo (crear, link → idioma + saludo, guardar sin código 403, con código y con QR OK, link nuevo revoca el anterior y su sesión, /c/CODIGO, CSV); admin sin Access → 404/401; QR decodificado con OpenCV; 375 px sin desborde.
- Deshacer todo: `git revert --no-edit 805825b..HEAD`
- Deshacer un archivo: `git checkout 805825b -- <ruta>` y commit

## 2026-12-15 22:40 — Construir + Auditar/Pulir — Llave única, +1 e hijos, dos plazos, tono, auditoría
- Pedido: "que nadie pueda entrar y cambiar los datos de invitados ni que se agregue gente que no fue invitada personalmente… los hijos son ilimitados… no quiero que parezca una web publicitaria… corre todos los skills que tengo sobre webs… me gustan los dos plazos de confirmacion"
- Antes: 69b48b0 · Después: 3492714 (commits: 17ac129, 3f57362, 7e0ac4c, 3492714)
- Archivos: functions/_lib/validate.ts, functions/_lib/http.ts, functions/api/{rsvp,invitation}.ts, db/schema.sql, scripts/gen-codes.ts, src/scripts/rsvp.ts, src/pages/[lang]/rsvp.astro, src/i18n/*.ts, src/styles/global.css, src/components/Board.astro, DESIGN.md, README.md, docs/{BACKLOG,REFERENCIAS}.md, tests/
- Por qué: modelo de acceso por código único; +1 y hijos solo donde los habilitamos; plazos 15.04 / 25.05.2028; textos sin tono publicitario; hallazgos del detector impeccable (colores sueltos, franjas laterales).
- Verificado: 42 tests, API local (envíos en paralelo, adulto como hijo, otra invitación), 375 y 1440 px sin desborde, consola sin errores nuevos. Auditoría en _registro/auditorias/2026-12-15-boda-web.md (21/24).
- Deshacer todo: `git revert --no-edit 69b48b0..3492714`
- Deshacer un archivo: `git checkout 69b48b0 -- <ruta>` y commit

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
