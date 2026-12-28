// Signing a guest in from the personal QR code or link (/i/<token>).
import { isLocale, type Env } from './http';
import { langCookie, sessionCookie, signSession } from './session';
import { pickLocale } from '../index';

export const redirect = (location: string, cookies: string[] = []) => {
  const headers = new Headers({ Location: location, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' });
  for (const c of cookies) headers.append('Set-Cookie', c);
  return new Response(null, { status: 302, headers });
};

export const invalidLink = (request: Request) =>
  redirect(`/${pickLocale(request.headers.get('Accept-Language'))}/rsvp/?link=invalid`);

/** Session cookie + the language we chose for them, then their reply page. */
export async function openInvitation(row: { id: number; lang: string; link_version: number }, env: Env) {
  const lang = isLocale(row.lang) ? row.lang : 'en';
  const session = await signSession(row.id, row.link_version, true, env.SESSION_SECRET);
  return redirect(`/${lang}/rsvp/`, [sessionCookie(session), langCookie(lang)]);
}

/** Origin used in links printed on cards: PUBLIC_ORIGIN once the domain is live, else the admin page's own. */
export const publicOrigin = (request: Request, env: Env) =>
  env.PUBLIC_ORIGIN?.replace(/\/+$/, '') || new URL(request.url).origin;
