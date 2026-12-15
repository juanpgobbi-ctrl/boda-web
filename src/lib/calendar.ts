// "Add to calendar": an .ics file (Apple, Outlook, any app) and a Google Calendar link.
// Times are local Timișoara time (Europe/Bucharest); the .ics carries the TZID so phones convert correctly.

export interface CalendarEvent {
  uid: string;        // stable id, e.g. "wedding@juanandreea"
  title: string;
  start: string;      // "2028-06-10T17:00" local time
  end: string;        // "2028-06-11T02:00"
  location?: string;
  description?: string;
}

const TZ = 'Europe/Bucharest';

// Outlook needs the zone defined inside the file (EET/EEST, EU daylight-saving rules).
const VTIMEZONE = [
  'BEGIN:VTIMEZONE', `TZID:${TZ}`,
  'BEGIN:DAYLIGHT', 'TZOFFSETFROM:+0200', 'TZOFFSETTO:+0300', 'TZNAME:EEST', 'DTSTART:19700329T030000', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU', 'END:DAYLIGHT',
  'BEGIN:STANDARD', 'TZOFFSETFROM:+0300', 'TZOFFSETTO:+0200', 'TZNAME:EET', 'DTSTART:19701025T040000', 'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU', 'END:STANDARD',
  'END:VTIMEZONE',
];

const compact = (local: string) => local.replace(/[-:]/g, '').slice(0, 13) + '00'; // 20280610T170000

/** RFC 5545 text escaping: backslash, semicolon, comma, newline. */
export function escapeText(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

/** RFC 5545 line folding at 75 octets. */
function fold(line: string): string {
  const bytes = new TextEncoder().encode(line);
  if (bytes.length <= 75) return line;
  const out: string[] = [];
  let current = '';
  let size = 0;
  for (const ch of line) {
    const n = new TextEncoder().encode(ch).length;
    if (size + n > (out.length ? 74 : 75)) { out.push(current); current = ''; size = 0; }
    current += ch; size += n;
  }
  out.push(current);
  return out.join('\r\n ');
}

export function toIcs(events: CalendarEvent[], stamp = new Date()): string {
  const dtstamp = stamp.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Juan & Andreea//Wedding//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', ...VTIMEZONE];
  for (const e of events) {
    lines.push(
      'BEGIN:VEVENT',
      `UID:${e.uid}`,
      `DTSTAMP:${dtstamp}`,
      `DTSTART;TZID=${TZ}:${compact(e.start)}`,
      `DTEND;TZID=${TZ}:${compact(e.end)}`,
      `SUMMARY:${escapeText(e.title)}`,
      ...(e.location ? [`LOCATION:${escapeText(e.location)}`] : []),
      ...(e.description ? [`DESCRIPTION:${escapeText(e.description)}`] : []),
      'END:VEVENT',
    );
  }
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}

export function googleCalendarUrl(e: CalendarEvent): string {
  const p = new URLSearchParams({
    action: 'TEMPLATE',
    text: e.title,
    dates: `${compact(e.start)}/${compact(e.end)}`,
    ctz: TZ,
  });
  if (e.location) p.set('location', e.location);
  if (e.description) p.set('details', e.description);
  return `https://calendar.google.com/calendar/render?${p}`;
}

/** Browser only: offers the .ics as a download. */
export function downloadIcs(events: CalendarEvent[], filename = 'juan-andreea-2028.ics'): void {
  const url = URL.createObjectURL(new Blob([toIcs(events)], { type: 'text/calendar;charset=utf-8' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
