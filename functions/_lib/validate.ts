// Server-side validation of an RSVP submission. Pure function: easy to test, no DB access.
export type EventKey = 'welcome' | 'wedding' | 'lunch';
export const MENUS = ['standard', 'vegetarian', 'vegan', 'kids'] as const;

export interface HouseholdRow {
  max_adults: number; max_children: number;
  inv_welcome: number; inv_wedding: number; inv_lunch: number;
}
export interface PersonRow { id: number; name: string | null; is_child: number; is_plus_one: number }

export interface CleanPerson {
  id: number; name: string | null;
  attends: Record<EventKey, 0 | 1 | null>;
  menu: (typeof MENUS)[number]; diet: string | null;
}
export interface CleanReply {
  arrival: string | null; departure: string | null; staying: string | null;
  needHelp: 0 | 1; shuttle: 0 | 1; contact: string | null; song: string | null; message: string | null;
}

export type Result = { ok: true; people: CleanPerson[]; reply: CleanReply } | { ok: false; error: string };

const str = (v: unknown, max: number): string | null => {
  if (typeof v !== 'string') return null;
  const s = v.replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, '').trim();
  return s ? s.slice(0, max) : null;
};
const date = (v: unknown): string | null => {
  const s = str(v, 10);
  return s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) ? s : null;
};
const yesNo = (v: unknown): 0 | 1 | null => (v === 'yes' ? 1 : v === 'no' ? 0 : null);

export function invitedEvents(h: HouseholdRow): EventKey[] {
  return (['welcome', 'wedding', 'lunch'] as const).filter((e) => h[`inv_${e}`] === 1);
}

export function validateReply(body: unknown, household: HouseholdRow, rows: PersonRow[]): Result {
  if (!body || typeof body !== 'object') return { ok: false, error: 'invalid' };
  const { people, reply } = body as { people?: Record<string, Record<string, unknown>>; reply?: Record<string, unknown> };
  if (!people || typeof people !== 'object' || !reply || typeof reply !== 'object') return { ok: false, error: 'invalid' };
  if (reply.consent !== true) return { ok: false, error: 'consent' };

  const events = invitedEvents(household);
  const known = new Map(rows.map((r) => [String(r.id), r]));
  // Only people that already belong to this household can be answered for: no adding guests.
  for (const id of Object.keys(people)) if (!known.has(id)) return { ok: false, error: 'invalid' };

  const clean: CleanPerson[] = [];
  let adults = 0;
  let children = 0;
  for (const row of rows) {
    const p = people[String(row.id)] ?? {};
    const attends = { welcome: null, wedding: null, lunch: null } as CleanPerson['attends'];
    for (const e of events) attends[e] = yesNo(p[e]);
    const menu = MENUS.includes(p.menu as never) ? (p.menu as CleanPerson['menu']) : row.is_child ? 'kids' : 'standard';
    const name = row.is_plus_one && !row.name ? str(p.name, 80) : row.name;
    if (Object.values(attends).some((a) => a === 1)) {
      if (row.is_child) children++; else adults++;
      if (row.is_plus_one && !name) return { ok: false, error: 'name' };
    }
    clean.push({ id: row.id, name, attends, menu, diet: str(p.diet, 200) });
  }
  if (adults > household.max_adults || children > household.max_children) return { ok: false, error: 'seats' };

  const arrival = date(reply.arrival);
  const departure = date(reply.departure);
  if (arrival && departure && departure < arrival) return { ok: false, error: 'dates' };

  return {
    ok: true,
    people: clean,
    reply: {
      arrival, departure,
      staying: str(reply.staying, 120),
      needHelp: reply.needHelp === true ? 1 : 0,
      shuttle: reply.shuttle === true ? 1 : 0,
      contact: str(reply.contact, 120),
      song: str(reply.song, 120),
      message: str(reply.message, 1000),
    },
  };
}
