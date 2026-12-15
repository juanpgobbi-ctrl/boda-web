// GET /api/invitation → the signed-in household, its people and its saved reply.
import { currentHousehold, error, isClosed, json, type Env } from '../_lib/http';
import { invitedEvents, type HouseholdRow } from '../_lib/validate';

interface PersonDb { id: number; name: string | null; is_child: number; is_plus_one: number; att_welcome: number | null; att_wedding: number | null; att_lunch: number | null; menu: string | null; diet: string | null }

const bool = (v: number | null) => (v === null ? undefined : v === 1);

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const id = await currentHousehold(request, env);
  if (!id) return json({ signedIn: false });

  const h = await env.DB.prepare('SELECT name, max_adults, max_children, inv_welcome, inv_wedding, inv_lunch FROM households WHERE id = ?')
    .bind(id).first<HouseholdRow & { name: string }>();
  if (!h) return json({ signedIn: false });

  const people = await env.DB.prepare('SELECT id, name, is_child, is_plus_one, att_welcome, att_wedding, att_lunch, menu, diet FROM people WHERE household_id = ? ORDER BY id')
    .bind(id).all<PersonDb>();
  const reply = await env.DB.prepare('SELECT arrival, departure, staying, need_help, shuttle, contact, song, message FROM replies WHERE household_id = ?')
    .bind(id).first<Record<string, string | number | null>>();

  return json({
    household: { name: h.name, events: invitedEvents(h), locked: isClosed(env), seats: { adults: h.max_adults, children: h.max_children } },
    people: people.results.map((p) => ({
      id: p.id, name: p.name, isChild: p.is_child === 1, isPlusOne: p.is_plus_one === 1,
      attends: { welcome: bool(p.att_welcome), wedding: bool(p.att_wedding), lunch: bool(p.att_lunch) },
      menu: p.menu, diet: p.diet,
    })),
    reply: reply && {
      arrival: reply.arrival, departure: reply.departure, staying: reply.staying,
      needHelp: reply.need_help === 1, shuttle: reply.shuttle === 1,
      contact: reply.contact, song: reply.song, message: reply.message, consent: true,
    },
  });
};
