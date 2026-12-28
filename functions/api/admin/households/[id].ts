// PUT    /api/admin/households/:id → update an invitation and its people (people left out are removed).
// DELETE /api/admin/households/:id → delete the invitation, its people and its reply.
import { json, error, readJson, type Env } from '../../../_lib/http';
import { checkKind, validateHousehold } from '../../../_lib/admin';
import { householdValues, insertPeople } from './_shared';

const idOf = (v: unknown) => {
  const n = Number(v);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
};

export const onRequestPut: PagesFunction<Env> = async ({ request, env, params }) => {
  const id = idOf(params.id);
  if (!id) return error('invalid', 400);
  const result = validateHousehold(await readJson<unknown>(request));
  if (!result.ok) return error(result.error, 422);
  const h = result.value;

  const rows = (await env.DB.prepare('SELECT id, added_by_guest FROM people WHERE household_id = ?').bind(id).all<{ id: number; added_by_guest: number }>()).results;
  const existing = rows.map((r) => r.id);
  const byGuest = new Set(rows.filter((r) => r.added_by_guest === 1).map((r) => r.id));
  const kind = checkKind(h.people.filter((p) => !p.isChild && !(p.id !== null && byGuest.has(p.id))).length, h.plusOne);
  if (kind) return error(kind, 422);
  if (!(await env.DB.prepare('SELECT 1 FROM households WHERE id = ?').bind(id).first())) return error('notFound', 404);
  const kept = h.people.filter((p) => p.id !== null).map((p) => p.id as number);
  if (kept.some((pid) => !existing.includes(pid))) return error('people', 422); // ids from another invitation

  try {
    await env.DB.batch([
      env.DB.prepare(
        `UPDATE households SET name = ?, lang = ?, side = ?, grp = ?, intro = ?, notes = ?, plus_one_allowed = ?,
           inv_welcome = ?, inv_wedding = ?, inv_lunch = ? WHERE id = ?`,
      ).bind(...householdValues(h), id),
      ...existing.filter((pid) => !kept.includes(pid)).map((pid) => env.DB.prepare('DELETE FROM people WHERE id = ? AND household_id = ?').bind(pid, id)),
      ...h.people.filter((p) => p.id !== null).map((p) =>
        env.DB.prepare('UPDATE people SET name = ?, is_child = ? WHERE id = ? AND household_id = ?').bind(p.name, p.isChild ? 1 : 0, p.id, id)),
      ...insertPeople(env.DB, id, h.people),
    ]);
  } catch (e) {
    if (String(e).includes('UNIQUE')) return error('duplicate', 409);
    throw e;
  }
  return json({ ok: true });
};

export const onRequestDelete: PagesFunction<Env> = async ({ env, params }) => {
  const id = idOf(params.id);
  if (!id) return error('invalid', 400);
  await env.DB.batch([
    env.DB.prepare('DELETE FROM reply_parts WHERE household_id = ?').bind(id),
    env.DB.prepare('DELETE FROM reopened_parts WHERE household_id = ?').bind(id),
    env.DB.prepare('DELETE FROM replies WHERE household_id = ?').bind(id),
    env.DB.prepare('DELETE FROM people WHERE household_id = ?').bind(id),
    env.DB.prepare('DELETE FROM households WHERE id = ?').bind(id),
  ]);
  return json({ ok: true });
};
