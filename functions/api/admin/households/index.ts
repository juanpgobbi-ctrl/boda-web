// GET  /api/admin/households → every invitation with its people, reply and personal link.
// POST /api/admin/households → create an invitation.
import { json, error, readJson, type Env } from '../../../_lib/http';
import { checkKind, validateHousehold } from '../../../_lib/admin';
import { invitationCode, linkToken } from '../../../_lib/link';
import { formatCode } from '../../../_lib/code-format';
import { householdValues, insertPeople } from './_shared';
import { publicOrigin } from '../../../_lib/open';

interface HouseholdDb {
  id: number; name: string; lang: string; side: string | null; grp: string | null; intro: string | null; notes: string | null;
  plus_one_allowed: number; inv_welcome: number; inv_wedding: number; inv_lunch: number; link_version: number;
}
interface PersonDb {
  id: number; household_id: number; name: string | null; is_child: number; age: number | null; is_plus_one: number; added_by_guest: number;
  att_welcome: number | null; att_wedding: number | null; att_lunch: number | null; menu: string | null; diet: string | null;
}
interface ReplyDb { household_id: number; [k: string]: string | number | null }

const yn = (v: number | null) => (v === null ? null : v === 1);

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const origin = publicOrigin(request, env);
  const [hs, ps, rs] = await Promise.all([
    env.DB.prepare('SELECT * FROM households ORDER BY name COLLATE NOCASE').all<HouseholdDb>(),
    env.DB.prepare('SELECT * FROM people ORDER BY added_by_guest, is_child, id').all<PersonDb>(),
    env.DB.prepare('SELECT * FROM replies').all<ReplyDb>(),
  ]);
  const replies = new Map(rs.results.map((r) => [r.household_id, r]));
  const households = await Promise.all(hs.results.map(async (h) => {
    const r = replies.get(h.id);
    const link = `${origin}/i/${await linkToken(h.id, h.link_version, env.LINK_SECRET)}`;
    const code = await invitationCode(h.id, h.link_version, env.LINK_SECRET);
    return {
      id: h.id, name: h.name, lang: h.lang, side: h.side, group: h.grp, intro: h.intro, notes: h.notes,
      plusOne: h.plus_one_allowed === 1,
      events: { welcome: h.inv_welcome === 1, wedding: h.inv_wedding === 1, lunch: h.inv_lunch === 1 },
      link,                       // opens the site, personalised; asks for the code when saving
      code: formatCode(code),     // printed on the invitation
      qrLink: `${link}?c=${code}`, // in the QR code and the copied link: everything preloaded, no code to type
      shortLink: `${origin}/c/${formatCode(code)}`, // printed on the card, for typing by hand
      people: ps.results.filter((p) => p.household_id === h.id).map((p) => ({
        id: p.id, name: p.name, isChild: p.is_child === 1, age: p.age, isPlusOne: p.is_plus_one === 1, addedByGuest: p.added_by_guest === 1,
        attends: { welcome: yn(p.att_welcome), wedding: yn(p.att_wedding), lunch: yn(p.att_lunch) }, menu: p.menu, diet: p.diet,
      })),
      reply: r ? {
        updatedAt: r.updated_at, changes: r.changes, arrival: r.arrival, departure: r.departure, staying: r.staying,
        needHelp: r.need_help === 1, shuttle: r.shuttle === 1, contact: r.contact, song: r.song, message: r.message,
      } : null,
    };
  }));
  return json({ households, origin, originConfigured: Boolean(env.PUBLIC_ORIGIN) });
};

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const body = await readJson<unknown>(request);
  const result = validateHousehold(body);
  if (!result.ok) return error(result.error, 422);
  if (result.value.people.some((p) => p.id !== null)) return error('people', 422);
  const kind = checkKind(result.value.people.filter((p) => !p.isChild).length, result.value.plusOne);
  if (kind) return error(kind, 422);
  const created = await env.DB.prepare(
    `INSERT INTO households (name, lang, side, grp, intro, notes, plus_one_allowed, inv_welcome, inv_wedding, inv_lunch)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id`,
  ).bind(...householdValues(result.value)).first<{ id: number }>();
  if (!created) return error('db', 500);
  await env.DB.batch(insertPeople(env.DB, created.id, result.value.people));
  return json({ ok: true, id: created.id }, 201);
};
