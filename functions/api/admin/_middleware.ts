// Every /api/admin request: authenticated admin, and same-origin for anything that changes data.
import { adminEmail } from '../../_lib/access';
import { error, sameOrigin, type Env } from '../../_lib/http';

export const onRequest: PagesFunction<Env> = async ({ request, env, next }) => {
  if (!(await adminEmail(request, env))) return error('auth', 401);
  if (request.method !== 'GET' && !sameOrigin(request)) return error('origin', 403);
  return next();
};
