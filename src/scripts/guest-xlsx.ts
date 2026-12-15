// Guest list as an Excel workbook: "Guests" has one row per person with filters on every column (sort by menu,
// child, reply…); "Summary" counts the main figures with formulas, so they follow any edit made in Excel.
import { colName, workbook, type Cell, type Sheet } from './xlsx';

type Ev = 'welcome' | 'wedding' | 'lunch';
export interface XPerson {
  name: string | null; isChild: boolean; age: number | null; isPlusOne: boolean; addedByGuest: boolean;
  attends: Record<Ev, boolean | null>; menu: string | null; diet: string | null;
}
export interface XHousehold {
  name: string; lang: string; side: string | null; group: string | null; plusOne: boolean;
  events: Record<Ev, boolean>; code: string; qrLink: string; people: XPerson[];
  reply: null | { updatedAt: string; arrival: string | null; departure: string | null; staying: string | null;
    needHelp: boolean; shuttle: boolean; contact: string | null; song: string | null; message: string | null };
}

const MENU: Record<string, string> = { standard: 'Standard', vegetarian: 'Vegetarian', vegan: 'Vegan', kids: 'Kids' };
const SIDE: Record<string, string> = { J: 'Juan', A: 'Andreea', both: 'Both' };
const HEADER = ['Invitation', 'Type', 'Language', 'Side', 'Group', 'Person', 'Adult / child', 'Age', 'Partner (+1)',
  'Added by them', 'Friday welcome', 'Wedding', 'Sunday lunch', 'Menu', 'Dietary needs', 'Arrival', 'Departure',
  'Staying at', 'Shuttle', 'Wants help with a place', 'Contact', 'Song', 'Message', 'Last reply', 'Code', 'Link'];
const col = (title: string) => colName(HEADER.indexOf(title));

const day = (iso: string | null) => {
  const m = iso?.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
};
/** yes / no / no answer, or blank when that event is not on their invitation. */
const answer = (invited: boolean, v: boolean | null) => (!invited ? null : v === true ? 'Yes' : v === false ? 'No' : 'No answer');

function personRow(h: XHousehold, p: XPerson): Cell[] {
  const invitedAdults = h.people.filter((x) => !x.isChild && !x.addedByGuest).length;
  const r = h.reply;
  return [
    h.name, invitedAdults >= 2 ? 'Couple' : 'One person', h.lang.toUpperCase(), h.side ? SIDE[h.side] ?? h.side : null, h.group,
    p.name, p.isChild ? 'Child' : 'Adult', p.age, p.isPlusOne ? 'Yes' : null, p.addedByGuest ? 'Yes' : null,
    answer(h.events.welcome, p.attends.welcome), answer(h.events.wedding, p.attends.wedding), answer(h.events.lunch, p.attends.lunch),
    p.attends.wedding === true && p.menu ? MENU[p.menu] ?? p.menu : null, p.diet,
    day(r?.arrival ?? null), day(r?.departure ?? null), r?.staying ?? null,
    r ? (r.shuttle ? 'Yes' : 'No') : null, r ? (r.needHelp ? 'Yes' : 'No') : null,
    r?.contact ?? null, r?.song ?? null, r?.message ?? null, day(r?.updatedAt ?? null), h.code, h.qrLink,
  ];
}

export function guestWorkbook(households: XHousehold[]): Uint8Array {
  const rows = households.flatMap((h) => h.people.map((p) => personRow(h, p)));
  // Whole columns, so rows added later in Excel are counted too (the header never matches the values).
  const range = (title: string) => `Guests!$${col(title)}:$${col(title)}`;
  const count = (pairs: [string, string][]) => ({
    formula: `COUNTIFS(${pairs.map(([t, v]) => `${range(t)},"${v}"`).join(',')})`,
    value: rows.filter((r) => pairs.every(([t, v]) => r[HEADER.indexOf(t)] === v)).length,
  });
  const people = households.flatMap((h) => h.people);
  const summary: Cell[][] = [
    ['Invitations', households.length],
    ['Invitations that replied', households.filter((h) => h.reply).length],
    ['People on the list', people.length],
    ['Wedding: yes', count([['Wedding', 'Yes']])],
    ['Wedding: no', count([['Wedding', 'No']])],
    ['Wedding: no answer yet', count([['Wedding', 'No answer']])],
    ['Adults coming', count([['Wedding', 'Yes'], ['Adult / child', 'Adult']])],
    ['Children coming', count([['Wedding', 'Yes'], ['Adult / child', 'Child']])],
    ['Partners (+1) coming', count([['Wedding', 'Yes'], ['Partner (+1)', 'Yes']])],
    ...Object.values(MENU).map((m): Cell[] => [`Menu ${m.toLowerCase()}`, count([['Menu', m]])]),
    ['Friday welcome: yes', count([['Friday welcome', 'Yes']])],
    ['Sunday lunch: yes', count([['Sunday lunch', 'Yes']])],
  ];
  const sheets: Sheet[] = [
    { name: 'Guests', header: HEADER, rows, filter: true,
      widths: [26, 11, 9, 9, 10, 20, 12, 6, 11, 12, 13, 11, 12, 12, 22, 11, 11, 22, 9, 12, 24, 22, 30, 11, 10, 40] },
    { name: 'Summary', header: ['', 'Count'], rows: summary, widths: [28, 10] },
  ];
  return workbook(sheets);
}

export const guestFileName = (now = new Date()) =>
  `guests-${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}.xlsx`;
