// POST /api/session  { code, turnstile }  → sets the signed session cookie.
import { hashCode, normalizeCode } from '../../_lib/codes';
import { error, json, readJson, sameOrigin, type Env } from '../../_lib/http';
import { ipHash, isLimited, recordFailure, verifyTurnstile } from '../../_lib/guard';
import { sessionCookie, signSession } from '../../_lib/session';

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (!sameOrigin(request)) return error('origin', 403);
  const ip = await ipHash(request, env);
  if (await isLimited(env.DB, ip)) return error('limited', 429);

  const body = await readJson<{ code?: unknown; turnstile?: unknown }>(request);
  if (!body) return error('invalid', 400);
  if (!(await verifyTurnstile(body.turnstile, request, env))) {
    await recordFailure(env.DB, ip);
    return error('challenge', 400);
  }

  const code = normalizeCode(body.code);
  const row = code
    ? await env.DB.prepare('SELECT id FROM households WHERE code_hash = ?').bind(await hashCode(code, env.CODE_PEPPER)).first<{ id: number }>()
    : null;
  if (!row) {
    await recordFailure(env.DB, ip);
    return error('invalid', 404);
  }
  const token = await signSession(row.id, env.SESSION_SECRET);
  return json({ ok: true }, 200, { 'Set-Cookie': sessionCookie(token) });
};
