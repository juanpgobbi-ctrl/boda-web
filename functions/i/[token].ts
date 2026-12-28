// GET /i/<token> → the personal link, printed as the second QR code of the invitation (the first one is the public
// site). Signs the guest in, sets the language we chose for them and opens their reply. It keeps working after they
// reply: what can be sent only once is each part of the reply (functions/api/rsvp.ts).
import type { Env } from '../_lib/http';
import { checkToken, parseToken } from '../_lib/link';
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
  return openInvitation(row, env);
};
