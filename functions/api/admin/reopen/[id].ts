// POST /api/admin/reopen/:id { part } → the guest can send that part again. Their previous answers stay filled in.
import { json, error, readJson, type Env } from '../../../_lib/http';
import { isPart } from '../../../_lib/validate';

export const onRequestPost: PagesFunction<Env> = async ({ request, env, params }) => {
  const id = Number(params.id);
  const part = (await readJson<{ part?: unknown }>(request))?.part;
  if (!Number.isSafeInteger(id) || id <= 0 || !isPart(part)) return error('invalid', 400);
  const [gone] = await env.DB.batch([
    env.DB.prepare('DELETE FROM reply_parts WHERE household_id = ? AND part = ?').bind(id, part),
    env.DB.prepare('INSERT OR IGNORE INTO reopened_parts (household_id, part) SELECT id, ? FROM households WHERE id = ?').bind(part, id),
  ]);
  return gone.meta.changes ? json({ ok: true }) : error('notFound', 404);
};
