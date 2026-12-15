import { describe, expect, it } from 'vitest';
import { MAX_CHILDREN, phaseFor, validateReply, type HouseholdRow, type PersonRow } from '../functions/_lib/validate';

const h: HouseholdRow = { plus_one_allowed: 1, children_allowed: 1, inv_welcome: 1, inv_wedding: 1, inv_lunch: 0 };
const noExtras: HouseholdRow = { ...h, plus_one_allowed: 0, children_allowed: 0 };
const rows: PersonRow[] = [
  { id: 1, name: 'Ana', is_child: 0, is_plus_one: 0, added_by_guest: 0 },
  { id: 2, name: 'Leo', is_child: 0, is_plus_one: 1, added_by_guest: 1 },
  { id: 3, name: 'Mia', is_child: 1, is_plus_one: 0, added_by_guest: 1 },
];
const body = (extra: object = {}, reply: object = {}) => ({ people: {}, added: [], removed: [], ...extra, reply: { consent: true, ...reply } });
const child = (name: string) => ({ kind: 'child', name, age: '4', wedding: 'yes' });

describe('people we invited', () => {
  it('saves answers and fills defaults', () => {
    const r = validateReply(body({ people: { 1: { wedding: 'yes', welcome: 'no', menu: 'vegan' }, 3: { wedding: 'yes' } } }), h, rows, 'open');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.people.find((p) => p.id === 1)).toMatchObject({ menu: 'vegan', attends: { welcome: 0, wedding: 1, lunch: null } });
    expect(r.people.find((p) => p.id === 3)?.menu).toBe('kids');
  });
  it('ignores events the household is not invited to', () => {
    const r = validateReply(body({ people: { 1: { lunch: 'yes' } } }), h, rows, 'open');
    expect(r.ok && r.people[0].attends.lunch).toBe(null);
  });
  it('cannot rename someone we invited', () => {
    const r = validateReply(body({ people: { 1: { name: 'Hacker' } } }), h, rows, 'open');
    expect(r.ok && r.people[0].name).toBe('Ana');
  });
  it('rejects ids from another household and people we invited being removed', () => {
    expect(validateReply(body({ people: { 99: {} } }), h, rows, 'open')).toEqual({ ok: false, error: 'invalid' });
    expect(validateReply(body({ removed: [1] }), h, rows, 'open')).toEqual({ ok: false, error: 'invalid' });
  });
  it('requires consent', () => {
    expect(validateReply({ people: {}, reply: {} }, h, rows, 'open')).toEqual({ ok: false, error: 'consent' });
  });
});

describe('+1 and children', () => {
  it('allows only one +1, and only where enabled', () => {
    const second = { added: [{ kind: 'plusOne', name: 'Max', wedding: 'yes' }] };
    expect(validateReply(body(second), h, rows, 'open')).toEqual({ ok: false, error: 'plusOne' });
    const swap = validateReply(body({ ...second, removed: [2] }), h, rows, 'open');
    expect(swap.ok && swap.added[0].name).toBe('Max');
    expect(validateReply(body(second), noExtras, rows.slice(0, 1), 'open')).toEqual({ ok: false, error: 'plusOne' });
  });
  it('adds any number of children where enabled, none elsewhere', () => {
    const many = Array.from({ length: 8 }, (_, i) => child(`Kid ${i}`));
    const r = validateReply(body({ added: many }), h, rows, 'open');
    expect(r.ok && r.added).toHaveLength(8);
    expect(validateReply(body({ added: [child('Kid')] }), noExtras, rows.slice(0, 1), 'open')).toEqual({ ok: false, error: 'children' });
    const flood = Array.from({ length: MAX_CHILDREN + 1 }, (_, i) => child(`Kid ${i}`));
    expect(validateReply(body({ added: flood }), h, rows.slice(0, 1), 'open')).toEqual({ ok: false, error: 'children' });
  });
  it('needs a name, and a child age between 0 and 17 (no adults through the children list)', () => {
    expect(validateReply(body({ added: [{ kind: 'child', name: '  ', age: '3' }] }), h, rows, 'open')).toEqual({ ok: false, error: 'name' });
    expect(validateReply(body({ added: [{ kind: 'adult', name: 'X' }] }), h, rows, 'open')).toEqual({ ok: false, error: 'name' });
    for (const age of ['40', '18', '', undefined, '2.5', '-1']) {
      expect(validateReply(body({ added: [{ kind: 'child', name: 'Ty', age }] }), h, rows, 'open')).toEqual({ ok: false, error: 'age' });
    }
    const r = validateReply(body({ added: [{ kind: 'child', name: 'Ty', age: '0' }] }), h, rows, 'open');
    expect(r.ok && r.added[0].age).toBe(0);
  });
  it('lets a guest correct the name of someone they added', () => {
    const r = validateReply(body({ people: { 2: { name: 'Leon' } } }), h, rows, 'open');
    expect(r.ok && r.people.find((p) => p.id === 2)?.name).toBe('Leon');
  });
});

describe('two deadlines', () => {
  it('computes the phase, both deadlines inclusive', () => {
    expect(phaseFor('2028-04-15', '2028-04-15', '2028-05-25')).toBe('open');
    expect(phaseFor('2028-04-16', '2028-04-15', '2028-05-25')).toBe('extras');
    expect(phaseFor('2028-05-25', '2028-04-15', '2028-05-25')).toBe('extras');
    expect(phaseFor('2028-05-26', '2028-04-15', '2028-05-25')).toBe('closed');
  });
  it('after the first deadline nobody can be added or removed', () => {
    expect(validateReply(body({ added: [child('Late')] }), h, rows, 'extras')).toEqual({ ok: false, error: 'locked' });
    expect(validateReply(body({ removed: [3] }), h, rows, 'extras')).toEqual({ ok: false, error: 'locked' });
    expect(validateReply(body({ people: { 1: { welcome: 'yes' } } }), h, rows, 'extras').ok).toBe(true);
  });
  it('after the second deadline nothing changes', () => {
    expect(validateReply(body(), h, rows, 'closed')).toEqual({ ok: false, error: 'closed' });
  });
});

describe('reply details', () => {
  it('trims, strips control characters and caps length', () => {
    const r = validateReply(body({ people: { 1: { diet: '  nuts\u0000 ' + 'x'.repeat(500) } } }, { message: 'hi\u0007' }), h, rows, 'open');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.people[0].diet?.startsWith('nuts')).toBe(true);
    expect(r.people[0].diet?.length).toBe(200);
    expect(r.reply.message).toBe('hi');
  });
  it('rejects departure before arrival and drops invalid dates', () => {
    expect(validateReply(body({}, { arrival: '2028-06-10', departure: '2028-06-08' }), h, rows, 'open')).toEqual({ ok: false, error: 'dates' });
    const r = validateReply(body({}, { arrival: 'tomorrow' }), h, rows, 'open');
    expect(r.ok && r.reply.arrival).toBe(null);
  });
});
