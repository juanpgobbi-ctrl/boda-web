// The admin page itself is only served to an authenticated admin.
import { adminEmail } from '../_lib/access';
import type { Env } from '../_lib/http';

export const onRequest: PagesFunction<Env> = async ({ request, env, next }) => {
  if (!(await adminEmail(request, env))) return new Response('Not found', { status: 404, headers: { 'Cache-Control': 'no-store' } });
  const res = await next();
  const out = new Response(res.body, res);
  out.headers.set('Cache-Control', 'no-store');
  return out;
};
