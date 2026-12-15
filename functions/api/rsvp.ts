// POST /api/rsvp → validates and stores the household's reply.
// Open phase: everything. Extras phase: only welcome/lunch attendance and the travel details.
import { currentPhase, currentSession, error, json, readJson, sameOrigin, type Env } from '../_lib/http';
import { checkCode } from '../_lib/link';
import { normalizeCode } from '../_lib/code-format';
import { ipHash, isLimited, recordFailure } from '../_lib/guard';
import { sessionCookie, signSession } from '../_lib/session';
import { validateReply, type HouseholdRow, type PersonRow, type Result } from '../_lib/validate';

type Ok = Extract<Result, { ok: true }>;

function peopleStatements(db: D1Database, id: number, r: Ok): D1PreparedStatement[] {
  if (r.phase === 'extras') {
    return r.people.map((p) =>
      db.prepare('UPDATE people SET att_welcome = ?, att_lunch = ? WHERE id = ? AND household_id = ?')
        .bind(p.attends.welcome, p.attends.lunch, p.id, id));
  }
  return [
    ...r.removed.map((pid) => db.prepare('DELETE FROM people WHERE id = ? AND household_id = ? AND added_by_guest = 1').bind(pid, id)),
    ...r.people.map((p) =>
      db.prepare('UPDATE people SET name = ?, att_welcome = ?, att_wedding = ?, att_lunch = ?, menu = ?, diet = ? WHERE id = ? AND household_id = ?')
        .bind(p.name, p.attends.welcome, p.attends.wedding, p.attends.lunch, p.menu, p.diet, p.id, id)),
    ...r.added.map((p) =>
      db.prepare(`INSERT INTO people (household_id, name, is_child, age, is_plus_one, added_by_guest, att_welcome, att_wedding, att_lunch, menu, diet)
                  VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?)`)
        .bind(id, p.name, p.kind === 'child' ? 1 : 0, p.age, p.kind === 'plusOne' ? 1 : 0, p.attends.welcome, p.attends.wedding, p.attends.lunch, p.menu, p.diet)),
  ];
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (!sameOrigin(request)) return error('origin', 403);
  const session = await currentSession(request, env);
  if (!session) return error('auth', 401);
  const id = session.id;
  const phase = currentPhase(env);
  if (phase === 'closed') return error('closed', 403);

  const body = await readJson<Record<string, unknown>>(request);
  if (!body) return error('invalid', 400);

  // Saving needs the invitation code once (the QR link already carries it). Then the session remembers it.
  let upgraded: string | null = null;
  if (!session.canEdit) {
    const ip = await ipHash(request, env);
    if (await isLimited(env.DB, ip)) return error('limited', 429);
    const code = normalizeCode(body.code);
    if (!code || !(await checkCode(code, id, session.version, env.LINK_SECRET))) {
      await recordFailure(env.DB, ip);
      return error('code', 403);
    }
    upgraded = sessionCookie(await signSession(id, session.version, true, env.SESSION_SECRET));
  }

  const h = await env.DB.prepare('SELECT plus_one_allowed, inv_welcome, inv_wedding, inv_lunch FROM households WHERE id = ?').bind(id).first<HouseholdRow>();
  if (!h) return error('auth', 401);
  const rows = (await env.DB.prepare('SELECT id, name, is_child, is_plus_one, added_by_guest FROM people WHERE household_id = ?').bind(id).all<PersonRow>()).results;

  const result = validateReply(body, h, rows, phase);
  if (!result.ok) return error(result.error, 422);

  const r = result.reply;
  try {
    await env.DB.batch([
      ...peopleStatements(env.DB, id, result),
      env.DB.prepare(
        `INSERT INTO replies (household_id, arrival, departure, staying, need_help, shuttle, contact, song, message, consent_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
         ON CONFLICT(household_id) DO UPDATE SET arrival = excluded.arrival, departure = excluded.departure, staying = excluded.staying,
           need_help = excluded.need_help, shuttle = excluded.shuttle, contact = excluded.contact, song = excluded.song,
           message = excluded.message, consent_at = excluded.consent_at, updated_at = datetime('now'), changes = replies.changes + 1`,
      ).bind(id, r.arrival, r.departure, r.staying, r.needHelp, r.shuttle, r.contact, r.song, r.message),
    ]);
  } catch (e) {
    // The batch is one transaction: a unique-index hit (double submit, same name twice) changes nothing.
    if (String(e).includes('UNIQUE')) return error('duplicate', 409);
    throw e;
  }
  return json({ ok: true, phase }, 200, upgraded ? { 'Set-Cookie': upgraded } : {});
};
