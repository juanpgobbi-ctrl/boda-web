// @ts-check
import { defineConfig } from 'astro/config';

// Static site on Cloudflare Pages. Dynamic parts (RSVP, gated content) live in /functions.
export default defineConfig({
  site: 'https://example.com', // TODO: replace with the purchased domain
  output: 'static',
  trailingSlash: 'always',
  i18n: {
    locales: ['en', 'es', 'ro', 'de'],
    defaultLocale: 'en',
    routing: { prefixDefaultLocale: true, redirectToDefaultLocale: false },
  },
  build: { inlineStylesheets: 'never' },
  experimental: {
    // CSP as a <meta> tag with hashes of every script/style Astro emits. Turnstile is the only third party.
    csp: {
      directives: [
        "default-src 'self'",
        "img-src 'self' data:",
        "font-src 'self'",
        "connect-src 'self'",
        'frame-src https://challenges.cloudflare.com',
      ],
      scriptDirective: { resources: ["'self'", 'https://challenges.cloudflare.com'] },
    },
  },
});
