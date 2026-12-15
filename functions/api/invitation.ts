// GET /api/invitation → the signed-in household, its people, its saved reply and the current phase.
import { currentPhase, currentSession, deadlines, json, type Env } from '../_lib/http';
import { invitedEvents, type HouseholdRow } from '../_lib/validate';

interface PersonDb {
  id: number; name: string | null; is_child: number; age: number | null; is_plus_one: number; added_by_guest: number;
  att_welcome: number | null; att_wedding: number | null; att_lunch: number | null; menu: string | null; diet: string | null;
}

const bool = (v: number | null) => (v === null ? undefined : v === 1);
const signedOut = () => json({ signedIn: false });

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const session = await currentSession(request, env);
  if (!session) return signedOut();
  const id = session.id;

  const h = await env.DB.prepare('SELECT name, intro, plus_one_allowed, inv_welcome, inv_wedding, inv_lunch FROM households WHERE id = ?')
    .bind(id).first<HouseholdRow & { name: string; intro: string | null }>();
  if (!h) return signedOut();

  const people = await env.DB.prepare(
    'SELECT id, name, is_child, age, is_plus_one, added_by_guest, att_welcome, att_wedding, att_lunch, menu, diet FROM people WHERE household_id = ? ORDER BY added_by_guest, is_child, id',
  ).bind(id).all<PersonDb>();
  const reply = await env.DB.prepare('SELECT arrival, departure, staying, need_help, shuttle, contact, song, message FROM replies WHERE household_id = ?')
    .bind(id).first<Record<string, string | number | null>>();

  return json({
    signedIn: true,
    household: {
      name: h.name, intro: h.intro, events: invitedEvents(h), phase: currentPhase(env), deadlines: deadlines(env),
      plusOneAllowed: h.plus_one_allowed === 1, canEdit: session.canEdit,
    },
    people: people.results.map((p) => ({
      id: p.id, name: p.name, isChild: p.is_child === 1, age: p.age, isPlusOne: p.is_plus_one === 1, addedByGuest: p.added_by_guest === 1,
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
