// GET /i/<token>[?c=CODE] → the personal invitation link (printed as text and as a QR code that includes the code).
// Signs the guest in, sets the language we chose for them and opens the site in it. With a valid code the session
// can also save replies; without it the guest sees everything and is asked for the code only when saving.
import { isLocale, type Env } from '../_lib/http';
import { checkCode, checkToken, parseToken } from '../_lib/link';
import { normalizeCode } from '../_lib/code-format';
import { ipHash, isLimited, recordFailure } from '../_lib/guard';
import { langCookie, sessionCookie, signSession } from '../_lib/session';
import { pickLocale } from '../index';

const redirect = (location: string, cookies: string[] = []) => {
  const headers = new Headers({ Location: location, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' });
  for (const c of cookies) headers.append('Set-Cookie', c);
  return new Response(null, { status: 302, headers });
};

export const onRequestGet: PagesFunction<Env> = async ({ request, env, params }) => {
  const fallback = `/${pickLocale(request.headers.get('Accept-Language'))}/rsvp/?link=invalid`;
  const ip = await ipHash(request, env);
  if (await isLimited(env.DB, ip)) return redirect(fallback);

  const parsed = parseToken(String(params.token ?? ''));
  const row = parsed
    ? await env.DB.prepare('SELECT id, lang, link_version FROM households WHERE id = ?').bind(parsed.id).first<{ id: number; lang: string; link_version: number }>()
    : null;
  if (!parsed || !row || !(await checkToken(parsed.sig, row.id, row.link_version, env.LINK_SECRET))) {
    await recordFailure(env.DB, ip);
    return redirect(fallback);
  }
  const lang = isLocale(row.lang) ? row.lang : 'en';
  const code = normalizeCode(new URL(request.url).searchParams.get('c'));
  const canEdit = code ? await checkCode(code, row.id, row.link_version, env.LINK_SECRET) : false;
  if (code && !canEdit) await recordFailure(env.DB, ip);
  const session = await signSession(row.id, row.link_version, canEdit, env.SESSION_SECRET);
  return redirect(`/${lang}/`, [sessionCookie(session), langCookie(lang)]);
};
