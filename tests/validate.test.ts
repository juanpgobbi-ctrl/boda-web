import { describe, expect, it } from 'vitest';
import { validateReply, type HouseholdRow, type PersonRow } from '../functions/_lib/validate';

const household: HouseholdRow = { max_adults: 2, max_children: 1, inv_welcome: 1, inv_wedding: 1, inv_lunch: 0 };
const rows: PersonRow[] = [
  { id: 1, name: 'Ana', is_child: 0, is_plus_one: 0 },
  { id: 2, name: null, is_child: 0, is_plus_one: 1 },
  { id: 3, name: 'Mia', is_child: 1, is_plus_one: 0 },
];
const base = (people: object, reply: object = {}) => ({ people, reply: { consent: true, ...reply } });

describe('validateReply', () => {
  it('accepts a normal reply and fills defaults', () => {
    const r = validateReply(base({ 1: { wedding: 'yes', welcome: 'no' }, 3: { wedding: 'yes' } }), household, rows);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.people.find((p) => p.id === 3)?.menu).toBe('kids');
    expect(r.people.find((p) => p.id === 1)?.attends).toEqual({ welcome: 0, wedding: 1, lunch: null });
  });
  it('ignores answers for events the household is not invited to', () => {
    const r = validateReply(base({ 1: { lunch: 'yes' } }), household, rows);
    expect(r.ok && r.people[0].attends.lunch).toBe(null);
  });
  it('requires consent', () => {
    expect(validateReply({ people: {}, reply: {} }, household, rows)).toEqual({ ok: false, error: 'consent' });
  });
  it('rejects people from another household', () => {
    expect(validateReply(base({ 99: { wedding: 'yes' } }), household, rows)).toEqual({ ok: false, error: 'invalid' });
  });
  it('enforces the seat cap', () => {
    const tight = { ...household, max_adults: 1 };
    const r = validateReply(base({ 1: { wedding: 'yes' }, 2: { wedding: 'yes', name: 'Leo' } }), tight, rows);
    expect(r).toEqual({ ok: false, error: 'seats' });
  });
  it('requires a name for an attending plus-one', () => {
    expect(validateReply(base({ 2: { wedding: 'yes' } }), household, rows)).toEqual({ ok: false, error: 'name' });
  });
  it('trims, strips control characters and caps length', () => {
    const r = validateReply(base({ 1: { diet: '  nuts\u0000 ' + 'x'.repeat(500) } }, { message: 'hi\u0007' }), household, rows);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.people[0].diet?.startsWith('nuts')).toBe(true);
    expect(r.people[0].diet?.length).toBe(200);
    expect(r.reply.message).toBe('hi');
  });
  it('rejects departure before arrival and invalid dates', () => {
    expect(validateReply(base({}, { arrival: '2028-06-10', departure: '2028-06-08' }), household, rows)).toEqual({ ok: false, error: 'dates' });
    const r = validateReply(base({}, { arrival: 'tomorrow' }), household, rows);
    expect(r.ok && r.reply.arrival).toBe(null);
  });
});
