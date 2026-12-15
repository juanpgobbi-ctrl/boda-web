// GET /i/<token>[?c=CODE] → the personal invitation link (printed as text and as a QR code that includes the code).
// Signs the guest in, sets the language we chose for them and opens the site in it. With a valid code the session
// can also save replies; without it the guest sees everything and is asked for the code only when saving.
import type { Env } from '../_lib/http';
import { checkCode, checkToken, parseToken } from '../_lib/link';
import { normalizeCode } from '../_lib/code-format';
import { ipHash, isLimited, recordFailure } from '../_lib/guard';
import { invalidLink, openInvitation } from '../_lib/open';

export const onRequestGet: PagesFunction<Env> = async ({ request, env, params }) => {
  const ip = await ipHash(request, env);
  if (await isLimited(env.DB, ip)) return invalidLink(request);

  const parsed = parseToken(String(params.token ?? ''));
  const row = parsed
    ? await env.DB.prepare('SELECT id, lang, link_version FROM households WHERE id = ?').bind(parsed.id).first<{ id: number; lang: string; link_version: number }>()
    : null;
  if (!parsed || !row || !(await checkToken(parsed.sig, row.id, row.link_version, env.LINK_SECRET))) {
    await recordFailure(env.DB, ip);
    return invalidLink(request);
  }
  const code = normalizeCode(new URL(request.url).searchParams.get('c'));
  const canEdit = code ? await checkCode(code, row.id, row.link_version, env.LINK_SECRET) : false;
  if (code && !canEdit) await recordFailure(env.DB, ip);
  return openInvitation(row, canEdit, env);
};
