// GET / → the guest's language from Accept-Language, English otherwise.
const LOCALES = ['en', 'es', 'ro', 'de'] as const;

export function pickLocale(header: string | null): (typeof LOCALES)[number] {
  const ranked = (header ?? '')
    .split(',')
    .map((part) => {
      const [tag, q] = part.trim().split(';q=');
      return { lang: tag.slice(0, 2).toLowerCase(), q: q ? Number(q) : 1 };
    })
    .filter((x) => !Number.isNaN(x.q))
    .sort((a, b) => b.q - a.q);
  for (const { lang } of ranked) {
    const hit = LOCALES.find((l) => l === lang);
    if (hit) return hit;
  }
  return 'en';
}

export const onRequestGet: PagesFunction = async ({ request }) => {
  const url = new URL(request.url);
  const lang = pickLocale(request.headers.get('Accept-Language'));
  return new Response(null, {
    status: 302,
    headers: { Location: `/${lang}/${url.search}`, Vary: 'Accept-Language', 'Cache-Control': 'private, no-store' },
  });
};
