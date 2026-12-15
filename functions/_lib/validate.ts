// Server-side validation of an RSVP submission. Pure function: easy to test, no DB access.
// Rules: people we invited are fixed; a guest can add one +1 (only if allowed) and any number of
// children (only if allowed). Nobody else can be added. Two deadlines: after the first, only the
// extras (Friday welcome, Sunday lunch, travel, shuttle) can still change.
export type EventKey = 'welcome' | 'wedding' | 'lunch';
export type Phase = 'open' | 'extras' | 'closed';
export const MENUS = ['standard', 'vegetarian', 'vegan', 'kids'] as const;
export const MAX_CHILDREN = 30; // "unlimited" in practice; only stops a scripted flood
export const EXTRA_EVENTS: EventKey[] = ['welcome', 'lunch'];

export interface HouseholdRow {
  plus_one_allowed: number; children_allowed: number;
  inv_welcome: number; inv_wedding: number; inv_lunch: number;
}
export interface PersonRow { id: number; name: string | null; is_child: number; is_plus_one: number; added_by_guest: number }

type Attends = Record<EventKey, 0 | 1 | null>;
interface Answer { attends: Attends; menu: (typeof MENUS)[number]; diet: string | null }
export interface CleanPerson extends Answer { id: number; name: string | null }
export interface NewPerson extends Answer { kind: 'plusOne' | 'child'; name: string; age: number | null }
export interface CleanReply {
  arrival: string | null; departure: string | null; staying: string | null;
  needHelp: 0 | 1; shuttle: 0 | 1; contact: string | null; song: string | null; message: string | null;
}
export type Result =
  | { ok: true; phase: Phase; people: CleanPerson[]; added: NewPerson[]; removed: number[]; reply: CleanReply }
  | { ok: false; error: string };

type Raw = Record<string, unknown>;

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
const childAge = (v: unknown): number | null => {
  const n = typeof v === 'string' && v.trim() !== '' ? Number(v) : typeof v === 'number' ? v : NaN;
  return Number.isInteger(n) && n >= 0 && n <= 17 ? n : null;
};

export function invitedEvents(h: HouseholdRow): EventKey[] {
  return (['welcome', 'wedding', 'lunch'] as const).filter((e) => h[`inv_${e}`] === 1);
}

/** Dates as "YYYY-MM-DD"; both deadlines are inclusive. */
export function phaseFor(today: string, rsvpDeadline: string, extrasDeadline: string): Phase {
  if (today <= rsvpDeadline) return 'open';
  if (today <= extrasDeadline) return 'extras';
  return 'closed';
}

function answer(p: Raw, events: EventKey[], isChild: boolean): Answer {
  const attends: Attends = { welcome: null, wedding: null, lunch: null };
  for (const e of events) attends[e] = yesNo(p[e]);
  const menu = MENUS.includes(p.menu as never) ? (p.menu as Answer['menu']) : isChild ? 'kids' : 'standard';
  return { attends, menu, diet: str(p.diet, 200) };
}

function readAdded(added: unknown[], events: EventKey[]): NewPerson[] | 'name' | 'age' {
  const out: NewPerson[] = [];
  for (const item of added) {
    if (!item || typeof item !== 'object') return 'name';
    const p = item as Raw;
    const kind = p.kind === 'plusOne' || p.kind === 'child' ? p.kind : null;
    const name = str(p.name, 80);
    if (!kind || !name) return 'name';
    const age = kind === 'child' ? childAge(p.age) : null;
    if (kind === 'child' && age === null) return 'age'; // a "child" must be 0–17: no adult slots via the children list
    out.push({ kind, name, age, ...answer(p, events, kind === 'child') });
  }
  return out;
}

export function validateReply(body: unknown, h: HouseholdRow, rows: PersonRow[], phase: Phase): Result {
  if (phase === 'closed') return { ok: false, error: 'closed' };
  if (!body || typeof body !== 'object') return { ok: false, error: 'invalid' };
  const { people = {}, added = [], removed = [], reply } = body as { people?: unknown; added?: unknown; removed?: unknown; reply?: Raw };
  if (!people || typeof people !== 'object' || !Array.isArray(added) || !Array.isArray(removed) || !reply || typeof reply !== 'object') {
    return { ok: false, error: 'invalid' };
  }
  if (reply.consent !== true) return { ok: false, error: 'consent' };

  const events = invitedEvents(h);
  const known = new Map(rows.map((r) => [String(r.id), r]));
  const answers = people as Record<string, Raw>;
  for (const id of Object.keys(answers)) if (!known.has(id)) return { ok: false, error: 'invalid' };
  if (phase === 'extras' && (added.length || removed.length)) return { ok: false, error: 'locked' };

  // Only people the guest added themselves can be removed.
  const removedIds: number[] = [];
  for (const id of removed) {
    const row = known.get(String(id));
    if (!row || row.added_by_guest !== 1) return { ok: false, error: 'invalid' };
    removedIds.push(row.id);
  }
  const kept = rows.filter((r) => !removedIds.includes(r.id));

  const clean: CleanPerson[] = kept.map((row) => {
    const p = answers[String(row.id)] ?? {};
    // Names of people we invited are fixed; guest-added people may correct their own name.
    const name = row.added_by_guest === 1 ? (str(p.name, 80) ?? row.name) : row.name;
    return { id: row.id, name, ...answer(p, events, row.is_child === 1) };
  });

  const newPeople = readAdded(added, events);
  if (typeof newPeople === 'string') return { ok: false, error: newPeople };

  const guestRows = kept.filter((r) => r.added_by_guest === 1);
  const plusOnes = guestRows.filter((r) => r.is_plus_one === 1).length + newPeople.filter((p) => p.kind === 'plusOne').length;
  const children = guestRows.filter((r) => r.is_child === 1).length + newPeople.filter((p) => p.kind === 'child').length;
  if (plusOnes > (h.plus_one_allowed === 1 ? 1 : 0)) return { ok: false, error: 'plusOne' };
  if (children > (h.children_allowed === 1 ? MAX_CHILDREN : 0)) return { ok: false, error: 'children' };

  const arrival = date(reply.arrival);
  const departure = date(reply.departure);
  if (arrival && departure && departure < arrival) return { ok: false, error: 'dates' };

  return {
    ok: true,
    phase,
    people: clean,
    added: newPeople,
    removed: removedIds,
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
