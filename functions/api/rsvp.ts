// POST /api/rsvp → validates and stores the household's reply (only its own people, within seat caps).
import { currentHousehold, error, isClosed, json, readJson, sameOrigin, type Env } from '../_lib/http';
import { validateReply, type HouseholdRow, type PersonRow } from '../_lib/validate';

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (!sameOrigin(request)) return error('origin', 403);
  const id = await currentHousehold(request, env);
  if (!id) return error('auth', 401);
  if (isClosed(env)) return error('closed', 403);

  const body = await readJson<unknown>(request);
  if (!body) return error('invalid', 400);

  const h = await env.DB.prepare('SELECT max_adults, max_children, inv_welcome, inv_wedding, inv_lunch FROM households WHERE id = ?').bind(id).first<HouseholdRow>();
  if (!h) return error('auth', 401);
  const rows = (await env.DB.prepare('SELECT id, name, is_child, is_plus_one FROM people WHERE household_id = ?').bind(id).all<PersonRow>()).results;

  const result = validateReply(body, h, rows);
  if (!result.ok) return error(result.error, 422);

  const stmts = result.people.map((p) =>
    env.DB.prepare('UPDATE people SET name = ?, att_welcome = ?, att_wedding = ?, att_lunch = ?, menu = ?, diet = ? WHERE id = ? AND household_id = ?')
      .bind(p.name, p.attends.welcome, p.attends.wedding, p.attends.lunch, p.menu, p.diet, p.id, id),
  );
  const r = result.reply;
  stmts.push(
    env.DB.prepare(
      `INSERT INTO replies (household_id, arrival, departure, staying, need_help, shuttle, contact, song, message, consent_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
       ON CONFLICT(household_id) DO UPDATE SET arrival = excluded.arrival, departure = excluded.departure, staying = excluded.staying,
         need_help = excluded.need_help, shuttle = excluded.shuttle, contact = excluded.contact, song = excluded.song,
         message = excluded.message, consent_at = excluded.consent_at, updated_at = datetime('now'), changes = replies.changes + 1`,
    ).bind(id, r.arrival, r.departure, r.staying, r.needHelp, r.shuttle, r.contact, r.song, r.message),
  );
  await env.DB.batch(stmts);
  return json({ ok: true });
};
