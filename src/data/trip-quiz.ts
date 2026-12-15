// "Coming from far away?" quiz: five questions → a short list of trips around the wedding.
// Sketch: scores and transport frequencies are first estimates (verified: false) to be checked
// with real timetables before publishing. Texts per language come later (i18n keys = ids).

export type Days = 'short' | 'week' | 'twoWeeks' | 'more'; // 1–3, 4–7, 8–14, 15+ days besides the wedding
export type From = 'europe' | 'far';
export type East = 'never' | 'some' | 'romania';
export type Likes = 'cities' | 'nature' | 'both';

export interface Answers { days: Days; from: From; europeBefore: boolean; east: East; likes: Likes }

export const QUESTIONS = [
  { id: 'days', options: ['short', 'week', 'twoWeeks', 'more'] },
  { id: 'from', options: ['europe', 'far'] },
  { id: 'europeBefore', options: [true, false] },
  { id: 'east', options: ['never', 'some', 'romania'] },
  { id: 'likes', options: ['cities', 'nature', 'both'] },
] as const;

export interface Destination {
  id: string;
  name: string;
  kind: 'city' | 'nature' | 'mixed';
  region: 'romania' | 'balkans' | 'central';
  days: number;          // suggested stay
  classic: boolean;      // a "first time in Europe" highlight
  offTrack: boolean;     // rewarding for people who already know the region
  flexibility: 1 | 2 | 3; // 3 = many daily connections, dates easy to change
  verified: false;
}

export const TRIP_DESTINATIONS: Destination[] = [
  { id: 'timisoara', name: 'Timișoara', kind: 'city', region: 'romania', days: 1, classic: false, offTrack: false, flexibility: 3, verified: false },
  { id: 'danube', name: 'Clisura Dunării', kind: 'nature', region: 'romania', days: 2, classic: false, offTrack: true, flexibility: 1, verified: false },
  { id: 'sibiu', name: 'Sibiu', kind: 'mixed', region: 'romania', days: 2, classic: false, offTrack: false, flexibility: 2, verified: false },
  { id: 'brasov', name: 'Brașov · Bran · Sighișoara', kind: 'mixed', region: 'romania', days: 3, classic: true, offTrack: false, flexibility: 2, verified: false },
  { id: 'bucharest', name: 'București', kind: 'city', region: 'romania', days: 2, classic: false, offTrack: false, flexibility: 3, verified: false },
  { id: 'maramures', name: 'Maramureș', kind: 'nature', region: 'romania', days: 3, classic: false, offTrack: true, flexibility: 1, verified: false },
  { id: 'belgrade', name: 'Beograd', kind: 'city', region: 'balkans', days: 2, classic: false, offTrack: true, flexibility: 2, verified: false },
  { id: 'budapest', name: 'Budapest', kind: 'city', region: 'central', days: 2, classic: true, offTrack: false, flexibility: 3, verified: false },
  { id: 'vienna', name: 'Wien', kind: 'city', region: 'central', days: 2, classic: true, offTrack: false, flexibility: 3, verified: false },
];

const BUDGET: Record<Days, number> = { short: 3, week: 7, twoWeeks: 14, more: 21 };

export interface Pick { destination: Destination; score: number; reasons: string[] }

/** Scores every destination for these answers (reasons are i18n keys). */
export function score(a: Answers, d: Destination): Pick {
  let s = d.flexibility * 2; // easy connections first: guests can move their dates
  const reasons: string[] = ['reason.flexible'];
  if (a.likes !== 'both') {
    const wanted = a.likes === 'cities' ? 'city' : 'nature';
    if (d.kind === wanted) { s += 4; reasons.push(`reason.${a.likes}`); }
    else if (d.kind === 'mixed') s += 2;
    else s -= 3;
  }
  if (!a.europeBefore && d.classic) { s += 3; reasons.push('reason.classic'); }
  if (a.east === 'romania' && d.offTrack) { s += 3; reasons.push('reason.offTrack'); }
  if (a.east === 'romania' && d.id === 'timisoara') s -= 4; // they already know it
  if (a.east === 'never' && d.region === 'romania') { s += 2; reasons.push('reason.romania'); }
  if (a.from === 'far' && d.region === 'central') s += 1; // usual gateway for long-haul flights
  if (a.days === 'short' && d.flexibility === 1) s -= 4; // remote places eat short trips
  return { destination: d, score: s, reasons };
}

/** Best destinations that fit the available days, best first. */
export function recommend(a: Answers, all = TRIP_DESTINATIONS): Pick[] {
  const budget = BUDGET[a.days];
  const ranked = all.map((d) => score(a, d)).filter((p) => p.score > 0).sort((x, y) => y.score - x.score);
  const out: Pick[] = [];
  let used = 0;
  for (const p of ranked) {
    if (used + p.destination.days > budget) continue;
    out.push(p);
    used += p.destination.days;
  }
  return out;
}
