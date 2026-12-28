import en from './en';
import es from './es';
import ro from './ro';
import de from './de';

export const LOCALES = ['en', 'es', 'ro', 'de'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'en';

const DICTS = { en, es, ro, de } satisfies Record<Locale, typeof en>;

export function isLocale(v: unknown): v is Locale {
  return typeof v === 'string' && (LOCALES as readonly string[]).includes(v);
}

export function dict(lang: Locale) {
  return DICTS[lang];
}

/** getStaticPaths helper for every /[lang]/ page. */
export function langPaths() {
  return LOCALES.map((lang) => ({ params: { lang } }));
}

export const PAGES = ['', 'weekend', 'rsvp', 'travel', 'stay', 'gifts', 'explore', 'faq'] as const;
export type PageSlug = (typeof PAGES)[number];

/** Prefixes a root path with the site's base ('/' on Cloudflare, '/boda-web/' on the GitHub Pages preview). */
export function withBase(path: string): string {
  return import.meta.env.BASE_URL.replace(/\/$/, '') + path;
}

export function href(lang: Locale, slug: string = ''): string {
  return withBase(slug ? `/${lang}/${slug}/` : `/${lang}/`);
}
