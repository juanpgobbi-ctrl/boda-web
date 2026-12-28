import { describe, expect, it } from 'vitest';
import { MAX_CHILDREN, invitedParts, partState, phaseFor, validateReply, type HouseholdRow, type PersonRow } from '../functions/_lib/validate';

const h: HouseholdRow = { plus_one_allowed: 1, inv_welcome: 1, inv_wedding: 1, inv_lunch: 0 };
const noExtras: HouseholdRow = { ...h, plus_one_allowed: 0 };
const rows: PersonRow[] = [
  { id: 1, name: 'Ana', is_child: 0, is_plus_one: 0, added_by_guest: 0 },
  { id: 2, name: 'Leo', is_child: 0, is_plus_one: 1, added_by_guest: 1 },
  { id: 3, name: 'Mia', is_child: 1, is_plus_one: 0, added_by_guest: 1 },
];
const all = { 1: { wedding: 'yes' }, 2: { wedding: 'yes' }, 3: { wedding: 'yes' } };
const body = (extra: object = {}, reply: object = {}) => ({ people: all, added: [], removed: [], ...extra, reply: { consent: true, ...reply } });
const child = (name: string) => ({ kind: 'child', name, age: '4', wedding: 'yes' });

describe('people we invited', () => {
  it('saves answers and fills defaults', () => {
    const r = validateReply(body({ people: { ...all, 1: { wedding: 'yes', welcome: 'no', menu: 'vegan' } } }), h, rows, 'wedding');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.people.find((p) => p.id === 1)).toMatchObject({ menu: 'vegan', attends: { welcome: null, wedding: 1, lunch: null } });
    expect(r.people.find((p) => p.id === 3)?.menu).toBe('kids');
  });
  it('refuses a part the household is not invited to', () => {
    expect(validateReply(body({ people: { 1: { lunch: 'yes' } } }), h, rows, 'lunch')).toEqual({ ok: false, error: 'invalid' });
  });
  it('needs a yes or a no from everyone, because a part is sent only once', () => {
    expect(validateReply(body({ people: { 1: { wedding: 'yes' } } }), h, rows, 'wedding')).toEqual({ ok: false, error: 'answer' });
  });
  it('cannot rename someone we invited', () => {
    const r = validateReply(body({ people: { ...all, 1: { wedding: 'yes', name: 'Hacker' } } }), h, rows, 'wedding');
    expect(r.ok && r.people[0].name).toBe('Ana');
  });
  it('rejects ids from another household and people we invited being removed', () => {
    expect(validateReply(body({ people: { 99: {} } }), h, rows, 'wedding')).toEqual({ ok: false, error: 'invalid' });
    expect(validateReply(body({ removed: [1] }), h, rows, 'wedding')).toEqual({ ok: false, error: 'invalid' });
  });
  it('requires consent', () => {
    expect(validateReply({ people: {}, reply: {} }, h, rows, 'wedding')).toEqual({ ok: false, error: 'consent' });
  });
});

describe('+1 and children', () => {
  it('allows only one +1, and only where enabled', () => {
    const second = { added: [{ kind: 'plusOne', name: 'Max', wedding: 'yes' }] };
    expect(validateReply(body(second), h, rows, 'wedding')).toEqual({ ok: false, error: 'plusOne' });
    const swap = validateReply(body({ ...second, removed: [2] }), h, rows, 'wedding');
    expect(swap.ok && swap.added[0].name).toBe('Max');
    expect(validateReply(body({ ...second, people: { 1: { wedding: 'no' } } }), noExtras, rows.slice(0, 1), 'wedding')).toEqual({ ok: false, error: 'plusOne' });
  });
  it('lets every invitation add any number of children', () => {
    const many = Array.from({ length: 8 }, (_, i) => child(`Kid ${i}`));
    const r = validateReply(body({ added: many }), h, rows, 'wedding');
    expect(r.ok && r.added).toHaveLength(8);
    expect(validateReply(body({ people: { 1: { wedding: 'yes' } }, added: [child('Kid')] }), noExtras, rows.slice(0, 1), 'wedding').ok).toBe(true);
    const flood = Array.from({ length: MAX_CHILDREN + 1 }, (_, i) => child(`Kid ${i}`));
    expect(validateReply(body({ added: flood }), h, rows, 'wedding')).toEqual({ ok: false, error: 'children' });
  });
  it('needs a name; the age is optional and kept only when 0–17', () => {
    expect(validateReply(body({ added: [{ kind: 'child', name: '  ', age: '3' }] }), h, rows, 'wedding')).toEqual({ ok: false, error: 'name' });
    expect(validateReply(body({ added: [{ kind: 'adult', name: 'X' }] }), h, rows, 'wedding')).toEqual({ ok: false, error: 'name' });
    const r = validateReply(body({ added: [{ ...child('Ty'), age: '0' }, { ...child('Bo'), age: undefined }, { ...child('Al'), age: '40' }] }), h, rows, 'wedding');
    expect(r.ok && r.added.map((p) => p.age)).toEqual([0, null, null]);
  });
  it('lets a guest correct the name of someone they added', () => {
    const r = validateReply(body({ people: { ...all, 2: { wedding: 'yes', name: 'Leon' } } }), h, rows, 'wedding');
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
});

describe('parts', () => {
  it('has one part per invited event, and the trip', () => expect(invitedParts(h)).toEqual(['wedding', 'welcome', 'trip']));
  it('opens the rest only after the wedding part', () => {
    expect(partState('wedding', h, [], [], 'open')).toBe('open');
    expect(partState('welcome', h, [], [], 'open')).toBe('later');
    expect(partState('welcome', h, ['wedding'], [], 'open')).toBe('open');
    expect(partState('trip', { ...h, inv_wedding: 0 }, [], [], 'open')).toBe('open');
  });
  it('locks a sent part and closes each one at its deadline, unless we reopened it', () => {
    expect(partState('wedding', h, ['wedding'], ['wedding'], 'open')).toBe('sent');
    expect(partState('wedding', h, [], [], 'extras')).toBe('closed');
    expect(partState('trip', h, ['wedding'], [], 'extras')).toBe('open');
    expect(partState('trip', h, ['wedding'], [], 'closed')).toBe('closed');
    expect(partState('wedding', h, [], ['wedding'], 'closed')).toBe('open');
  });
  it('welcome only takes attendance: nobody can be added there, and consent was already given', () => {
    const people = { 1: { welcome: 'yes' }, 2: { welcome: 'no' }, 3: { welcome: 'no' } };
    const r = validateReply({ people, reply: {} }, h, rows, 'welcome');
    expect(r.ok && r.people.map((p) => p.attends.welcome)).toEqual([1, 0, 0]);
    expect(validateReply({ people, added: [child('Late')], reply: {} }, h, rows, 'welcome')).toEqual({ ok: false, error: 'invalid' });
  });
  it('the trip needs no attendance', () => {
    const r = validateReply({ reply: { arrival: '2028-06-08', shuttle: true } }, h, rows, 'trip');
    expect(r.ok && r.reply).toMatchObject({ arrival: '2028-06-08', shuttle: 1 });
  });
});

describe('reply details', () => {
  it('trims, strips control characters and caps length', () => {
    const r = validateReply(body({ people: { ...all, 1: { wedding: 'yes', diet: '  nuts\u0000 ' + 'x'.repeat(500) } } }, { message: 'hi\u0007' }), h, rows, 'wedding');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.people[0].diet?.startsWith('nuts')).toBe(true);
    expect(r.people[0].diet?.length).toBe(200);
    expect(r.reply.message).toBe('hi');
  });
  it('rejects departure before arrival and drops invalid dates', () => {
    expect(validateReply(body({}, { arrival: '2028-06-10', departure: '2028-06-08' }), h, rows, 'wedding')).toEqual({ ok: false, error: 'dates' });
    const r = validateReply(body({}, { arrival: 'tomorrow' }), h, rows, 'wedding');
    expect(r.ok && r.reply.arrival).toBe(null);
  });
});
