import { describe, expect, it } from 'vitest';
import { escapeText, googleCalendarUrl, toIcs, type CalendarEvent } from '../src/lib/calendar';

const ev: CalendarEvent = {
  uid: 'wedding@test',
  title: 'Juan & Andreea, wedding',
  start: '2028-06-10T17:00',
  end: '2028-06-11T02:00',
  location: 'Somewhere; Timișoara',
  description: 'Line one\nLine two',
};

describe('toIcs', () => {
  const ics = toIcs([ev], new Date('2026-12-15T10:00:00Z'));
  it('is a valid calendar with local Bucharest times and CRLF line endings', () => {
    expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
    expect(ics).toContain('DTSTART;TZID=Europe/Bucharest:20280610T170000');
    expect(ics).toContain('DTEND;TZID=Europe/Bucharest:20280611T020000');
    expect(ics).toContain('DTSTAMP:20261215T100000Z');
    expect(ics).toContain('BEGIN:VTIMEZONE\r\nTZID:Europe/Bucharest');
    expect(ics.trimEnd().endsWith('END:VCALENDAR')).toBe(true);
  });
  it('escapes special characters', () => {
    expect(ics).toContain('SUMMARY:Juan & Andreea\\, wedding');
    expect(ics).toContain('LOCATION:Somewhere\; Timișoara');
    expect(ics).toContain('DESCRIPTION:Line one\\nLine two');
    expect(escapeText('a\\b')).toBe('a\\\\b');
  });
  it('folds lines longer than 75 bytes', () => {
    const long = toIcs([{ ...ev, description: 'ș'.repeat(100) }]);
    for (const line of long.split('\r\n')) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
  });
});

describe('googleCalendarUrl', () => {
  it('carries title, dates and time zone', () => {
    const url = new URL(googleCalendarUrl(ev));
    expect(url.hostname).toBe('calendar.google.com');
    expect(url.searchParams.get('dates')).toBe('20280610T170000/20280611T020000');
    expect(url.searchParams.get('ctz')).toBe('Europe/Bucharest');
    expect(url.searchParams.get('text')).toBe(ev.title);
  });
});
