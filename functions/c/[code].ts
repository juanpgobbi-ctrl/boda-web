// GET /c/<CODE> → short link printed on the card for people who type instead of scanning (e.g. /c/678-TFH).
// The code alone identifies the invitation: we derive every invitation's current code and look for it.
import type { Env } from '../_lib/http';
import { invitationCode } from '../_lib/link';
import { normalizeCode } from '../_lib/code-format';
import { ipHash, isLimited, recordFailure } from '../_lib/guard';
import { safeEqual } from '../_lib/session';
import { invalidLink, openInvitation } from '../_lib/open';

type Row = { id: number; lang: string; link_version: number };

export const onRequestGet: PagesFunction<Env> = async ({ request, env, params }) => {
  const ip = await ipHash(request, env);
  if (await isLimited(env.DB, ip)) return invalidLink(request);

  let raw = String(params.code ?? '');
  try { raw = decodeURIComponent(raw); } catch { /* keep as typed */ }
  const code = normalizeCode(raw);
  const rows = code
    ? (await env.DB.prepare('SELECT id, lang, link_version FROM households').all<Row>()).results
    : [];
  const matches: Row[] = [];
  for (const row of rows) {
    if (code && safeEqual(code, await invitationCode(row.id, row.link_version, env.LINK_SECRET))) matches.push(row);
  }
  if (matches.length !== 1) {
    await recordFailure(env.DB, ip);
    return invalidLink(request);
  }
  return openInvitation(matches[0], true, env);
};
