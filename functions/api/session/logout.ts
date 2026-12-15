import { error, json, sameOrigin, type Env } from '../../_lib/http';
import { clearCookie } from '../../_lib/session';

export const onRequestPost: PagesFunction<Env> = async ({ request }) => {
  if (!sameOrigin(request)) return error('origin', 403);
  return json({ ok: true }, 200, { 'Set-Cookie': clearCookie() });
};
