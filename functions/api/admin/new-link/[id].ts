// POST /api/admin/new-link/:id → a new personal link and code; the old ones and their sessions stop working.
import { json, error, type Env } from '../../../_lib/http';

export const onRequestPost: PagesFunction<Env> = async ({ env, params }) => {
  const id = Number(params.id);
  if (!Number.isSafeInteger(id) || id <= 0) return error('invalid', 400);
  const res = await env.DB.prepare('UPDATE households SET link_version = link_version + 1 WHERE id = ?').bind(id).run();
  return res.meta.changes ? json({ ok: true }) : error('notFound', 404);
};
