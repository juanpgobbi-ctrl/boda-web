// POST /api/rsvp { part, people, added, removed, reply } → stores one part of the reply. Each part can be sent once:
// the primary key of reply_parts is the lock, and everything goes in one transaction. We can reopen a part from the
// admin page. Afterwards an email with the details goes to us.
import { currentSession, error, json, readJson, sameOrigin, type Env } from '../_lib/http';
import { composeMail, sendMail, type MailPerson, type MailReply } from '../_lib/mail';
import { loadParts } from '../_lib/parts';
import { invitedParts, isPart, validateReply, type HouseholdRow, type Part, type PersonRow, type Result } from '../_lib/validate';

type Ok = Extract<Result, { ok: true }>;

function weddingStatements(db: D1Database, id: number, r: Ok): D1PreparedStatement[] {
  return [
    ...r.removed.map((pid) => db.prepare('DELETE FROM people WHERE id = ? AND household_id = ? AND added_by_guest = 1').bind(pid, id)),
    ...r.people.map((p) =>
      db.prepare('UPDATE people SET name = ?, att_wedding = ?, menu = ?, diet = ? WHERE id = ? AND household_id = ?')
        .bind(p.name, p.attends.wedding, p.menu, p.diet, p.id, id)),
    ...r.added.map((p) =>
      db.prepare(`INSERT INTO people (household_id, name, is_child, age, is_plus_one, added_by_guest, att_wedding, menu, diet)
                  VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?)`)
        .bind(id, p.name, p.kind === 'child' ? 1 : 0, p.age, p.kind === 'plusOne' ? 1 : 0, p.attends.wedding, p.menu, p.diet)),
    db.prepare(`INSERT INTO replies (household_id, contact, song, message, consent_at) VALUES (?, ?, ?, ?, datetime('now'))
                ON CONFLICT(household_id) DO UPDATE SET contact = excluded.contact, song = excluded.song, message = excluded.message,
                  consent_at = excluded.consent_at, updated_at = datetime('now'), changes = replies.changes + 1`)
      .bind(id, r.reply.contact, r.reply.song, r.reply.message),
  ];
}

function otherStatements(db: D1Database, id: number, r: Ok): D1PreparedStatement[] {
  const touch = db.prepare(`INSERT INTO replies (household_id, consent_at) VALUES (?, datetime('now'))
                            ON CONFLICT(household_id) DO UPDATE SET updated_at = datetime('now'), changes = replies.changes + 1`).bind(id);
  if (r.part === 'trip') {
    return [touch, db.prepare('UPDATE replies SET arrival = ?, departure = ?, staying = ?, need_help = ?, shuttle = ? WHERE household_id = ?')
      .bind(r.reply.arrival, r.reply.departure, r.reply.staying, r.reply.needHelp, r.reply.shuttle, id)];
  }
  const column = r.part === 'welcome' ? 'att_welcome' : 'att_lunch';
  const key = r.part === 'welcome' ? 'welcome' : 'lunch';
  return [touch, ...r.people.map((p) => db.prepare(`UPDATE people SET ${column} = ? WHERE id = ? AND household_id = ?`).bind(p.attends[key], p.id, id))];
}

async function notify(env: Env, id: number, name: string, h: HouseholdRow, part: Part) {
  const [people, reply, sent] = await Promise.all([
    env.DB.prepare('SELECT * FROM people WHERE household_id = ? ORDER BY added_by_guest, is_child, id').bind(id).all<MailPerson>(),
    env.DB.prepare('SELECT * FROM replies WHERE household_id = ?').bind(id).first<MailReply>(),
    env.DB.prepare('SELECT part FROM reply_parts WHERE household_id = ?').bind(id).all<{ part: Part }>(),
  ]);
  const ok = await sendMail(env, composeMail(name, part, people.results, reply, sent.results.map((r) => r.part), invitedParts(h)));
  if (ok) await env.DB.prepare('UPDATE reply_parts SET mailed = 1 WHERE household_id = ? AND part = ?').bind(id, part).run();
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env, waitUntil }) => {
  if (!sameOrigin(request)) return error('origin', 403);
  const session = await currentSession(request, env);
  if (!session) return error('auth', 401);
  const id = session.id;

  const body = await readJson<Record<string, unknown>>(request);
  if (!body || !isPart(body.part)) return error('invalid', 400);
  const part = body.part;

  const h = await env.DB.prepare('SELECT name, plus_one_allowed, inv_welcome, inv_wedding, inv_lunch FROM households WHERE id = ?')
    .bind(id).first<HouseholdRow & { name: string }>();
  if (!h) return error('auth', 401);
  const state = (await loadParts(id, h, env)).find((p) => p.part === part)?.state;
  if (state !== 'open') return error(state ?? 'invalid', state === 'sent' ? 409 : 403);

  const rows = (await env.DB.prepare('SELECT id, name, is_child, is_plus_one, added_by_guest FROM people WHERE household_id = ?').bind(id).all<PersonRow>()).results;
  const result = validateReply(body, h, rows, part);
  if (!result.ok) return error(result.error, 422);

  try {
    await env.DB.batch([
      env.DB.prepare('INSERT INTO reply_parts (household_id, part) VALUES (?, ?)').bind(id, part), // the lock
      env.DB.prepare('DELETE FROM reopened_parts WHERE household_id = ? AND part = ?').bind(id, part),
      ...(part === 'wedding' ? weddingStatements(env.DB, id, result) : otherStatements(env.DB, id, result)),
    ]);
  } catch (e) {
    // One transaction: if anything fails, nothing changes and the part stays open.
    if (String(e).includes('reply_parts')) return error('sent', 409);
    if (String(e).includes('UNIQUE')) return error('duplicate', 409);
    throw e;
  }
  waitUntil(notify(env, id, h.name, h, part));
  return json({ ok: true, part });
};
