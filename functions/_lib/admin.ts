// Validation and shaping for the admin area. Pure functions: tested without a database.
import { isLocale, type Locale } from './http';

export const MAX_PEOPLE = 40;
const SIDES = ['J', 'A', 'both'] as const;

export interface PersonInput { id: number | null; name: string; isChild: boolean }
export interface HouseholdInput {
  name: string; lang: Locale; side: (typeof SIDES)[number] | null; group: string | null;
  intro: string | null; notes: string | null; plusOne: boolean;
  events: { welcome: boolean; wedding: boolean; lunch: boolean };
  people: PersonInput[];
}
export type AdminResult = { ok: true; value: HouseholdInput } | { ok: false; error: string };

const text = (v: unknown, max: number): string | null => {
  if (typeof v !== 'string') return null;
  const s = v.replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, '').trim();
  return s ? s.slice(0, max) : null;
};
// Intro keeps line breaks.
const multiline = (v: unknown, max: number): string | null => {
  if (typeof v !== 'string') return null;
  const s = v.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, '').trim();
  return s ? s.slice(0, max) : null;
};

export function validateHousehold(body: unknown): AdminResult {
  if (!body || typeof body !== 'object') return { ok: false, error: 'invalid' };
  const b = body as Record<string, unknown>;
  const name = text(b.name, 120);
  if (!name) return { ok: false, error: 'name' };
  if (!isLocale(b.lang)) return { ok: false, error: 'lang' };
  const side = SIDES.includes(b.side as never) ? (b.side as HouseholdInput['side']) : null;
  const ev = (b.events ?? {}) as Record<string, unknown>;
  const events = { welcome: ev.welcome === true, wedding: ev.wedding === true, lunch: ev.lunch === true };
  if (!events.welcome && !events.wedding && !events.lunch) return { ok: false, error: 'events' };

  if (!Array.isArray(b.people) || b.people.length === 0 || b.people.length > MAX_PEOPLE) return { ok: false, error: 'people' };
  const people: PersonInput[] = [];
  const seen = new Set<number>();
  for (const raw of b.people) {
    if (!raw || typeof raw !== 'object') return { ok: false, error: 'people' };
    const p = raw as Record<string, unknown>;
    const personName = text(p.name, 80);
    if (!personName) return { ok: false, error: 'personName' };
    const id = p.id == null ? null : Number(p.id);
    if (id !== null && (!Number.isSafeInteger(id) || id <= 0 || seen.has(id))) return { ok: false, error: 'people' };
    if (id !== null) seen.add(id);
    people.push({ id, name: personName, isChild: p.isChild === true });
  }
  return {
    ok: true,
    value: {
      name, lang: b.lang, side, group: text(b.group, 40), intro: multiline(b.intro, 800), notes: multiline(b.notes, 1000),
      plusOne: b.plusOne === true, events, people,
    },
  };
}

/** CSV cell: quoted, and never starting with a formula character (Excel/Sheets formula injection). */
/** An invitation is for one person (who may bring a +1) or for a couple (each of them replies). Children come on top. */
export function checkKind(invitedAdults: number, plusOne: boolean): string | null {
  if (invitedAdults < 1 || invitedAdults > 2) return 'kind';
  if (plusOne && invitedAdults !== 1) return 'plusOneCouple';
  return null;
}

export function csvCell(v: unknown): string {
  let s = v == null ? '' : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}
export const csvRow = (cells: unknown[]) => cells.map(csvCell).join(',');
