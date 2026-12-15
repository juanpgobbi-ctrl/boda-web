import { describe, expect, it } from 'vitest';
import { recommend, TRIP_DESTINATIONS, type Answers } from '../src/data/trip-quiz';

const base: Answers = { days: 'week', from: 'far', europeBefore: false, east: 'never', likes: 'both' };
const ids = (a: Answers) => recommend(a).map((p) => p.destination.id);
const totalDays = (a: Answers) => recommend(a).reduce((n, p) => n + p.destination.days, 0);

describe('recommend', () => {
  it('never exceeds the days available', () => {
    expect(totalDays({ ...base, days: 'short' })).toBeLessThanOrEqual(3);
    expect(totalDays(base)).toBeLessThanOrEqual(7);
    expect(totalDays({ ...base, days: 'twoWeeks' })).toBeLessThanOrEqual(14);
  });
  it('a short trip avoids places with few connections', () => {
    const picks = recommend({ ...base, days: 'short' });
    for (const p of picks) expect(p.destination.flexibility).toBeGreaterThan(1);
  });
  it('first time in Europe brings the classics', () => {
    expect(ids(base).some((id) => ['budapest', 'vienna', 'brasov'].includes(id))).toBe(true);
  });
  it('nature lovers who know Romania get off-track nature, not Timișoara', () => {
    const r = ids({ ...base, days: 'twoWeeks', europeBefore: true, east: 'romania', likes: 'nature' });
    expect(r).not.toContain('timisoara');
    expect(r.some((id) => ['maramures', 'danube'].includes(id))).toBe(true);
  });
  it('city lovers get cities first', () => {
    const first = recommend({ ...base, likes: 'cities' })[0].destination;
    expect(first.kind).toBe('city');
  });
  it('all destinations are still marked unverified', () => {
    expect(TRIP_DESTINATIONS.every((d) => d.verified === false)).toBe(true);
  });
});
