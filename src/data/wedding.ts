// Public facts about the weekend. Anything unknown stays null and renders as "to be announced".
// Exact addresses are NOT stored here: they are served by /api/details only to signed-in guests.

export type EventKey = 'welcome' | 'wedding' | 'lunch';

export interface WeekendEvent {
  key: EventKey;
  day: 'fri' | 'sat' | 'sun';
  time: string | null; // "19:00"
  area: 'centre' | null; // public, coarse location only
}

export const WEDDING = {
  city: 'Timișoara',
  date: null as string | null, // ISO date of the Saturday once decided, e.g. "2028-06-10"
  rsvpDeadline: '2028-04-15',
  events: [
    { key: 'welcome', day: 'fri', time: '19:00', area: 'centre' },
    { key: 'wedding', day: 'sat', time: '17:00', area: null },
    { key: 'lunch', day: 'sun', time: '13:00', area: 'centre' },
  ] satisfies WeekendEvent[],
  contactEmail: null as string | null, // TODO: dedicated wedding address
};

export type Mode = 'train' | 'bus' | 'car' | 'plane';


// Structure for the "Explore" page. Descriptions will be written later.
