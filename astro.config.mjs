// @ts-check
import { defineConfig } from 'astro/config';

// Static site on Cloudflare Pages. Dynamic parts (RSVP, gated content) live in /functions.
// SITE_URL and SITE_BASE are set only for the private preview on GitHub Pages (see .github/workflows/pages.yml).
export default defineConfig({
  site: process.env.SITE_URL ?? 'https://example.com', // TODO: replace with the purchased domain
  base: process.env.SITE_BASE ?? '/',
  output: 'static',
  trailingSlash: 'always',
  i18n: {
    locales: ['en', 'es', 'ro', 'de'],
    defaultLocale: 'en',
    routing: { prefixDefaultLocale: true, redirectToDefaultLocale: false },
  },
  build: { inlineStylesheets: 'never' },
  experimental: {
    // CSP as a <meta> tag with hashes of every script/style Astro emits. No third parties.
    csp: {
      directives: [
        "default-src 'self'",
        "img-src 'self' data:",
        "font-src 'self'",
        "connect-src 'self'",
        "frame-src 'none'",
      ],
      scriptDirective: { resources: ["'self'"] },
    },
  },
});
