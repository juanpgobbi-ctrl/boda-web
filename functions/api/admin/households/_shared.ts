import type { HouseholdInput, PersonInput } from '../../../_lib/admin';

const bit = (b: boolean) => (b ? 1 : 0);

/** name, lang, side, grp, intro, notes, plus_one_allowed, inv_welcome, inv_wedding, inv_lunch */
export function householdValues(h: HouseholdInput) {
  return [h.name, h.lang, h.side, h.group, h.intro, h.notes, bit(h.plusOne), bit(h.events.welcome), bit(h.events.wedding), bit(h.events.lunch)];
}

export function insertPeople(db: D1Database, householdId: number, people: PersonInput[]) {
  return people.filter((p) => p.id === null).map((p) =>
    db.prepare('INSERT INTO people (household_id, name, is_child, menu) VALUES (?, ?, ?, ?)')
      .bind(householdId, p.name, bit(p.isChild), p.isChild ? 'kids' : null));
}
