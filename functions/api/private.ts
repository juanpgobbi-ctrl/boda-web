// GET /api/private → content that must not be in the static HTML: gift account and exact event details.
// Values come from encrypted Cloudflare secrets, never from the repository.
import { currentHousehold, json, type Env } from '../_lib/http';

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const id = await currentHousehold(request, env);
  if (!id) return json({ signedIn: false, gift: null, events: null });
  let events: unknown = null;
  try { events = env.EVENT_DETAILS ? JSON.parse(env.EVENT_DETAILS) : null; } catch { events = null; }
  return json({
    gift: env.GIFT_IBAN ? { holder: env.GIFT_HOLDER ?? null, iban: env.GIFT_IBAN, bic: env.GIFT_BIC ?? null } : null,
    events,
  });
};
