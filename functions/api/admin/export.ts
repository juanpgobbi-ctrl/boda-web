// GET /api/admin/export → one CSV row per person, for Excel / Google Sheets.
import type { Env } from '../../_lib/http';
import { csvRow } from '../../_lib/admin';

const yn = (v: number | null) => (v === null ? '' : v === 1 ? 'yes' : 'no');

export const onRequestGet: PagesFunction<Env> = async ({ env }) => {
  const rows = (await env.DB.prepare(
    `SELECT h.name AS invitation, h.lang, h.side, h.grp, p.name, p.is_child, p.age, p.is_plus_one, p.added_by_guest,
            p.att_welcome, p.att_wedding, p.att_lunch, p.menu, p.diet,
            r.arrival, r.departure, r.staying, r.shuttle, r.need_help, r.contact, r.updated_at
       FROM people p JOIN households h ON h.id = p.household_id LEFT JOIN replies r ON r.household_id = h.id
      ORDER BY h.name COLLATE NOCASE, p.added_by_guest, p.is_child, p.id`,
  ).all<Record<string, string | number | null>>()).results;
  const header = ['Invitation', 'Language', 'Side', 'Group', 'Person', 'Child', 'Age', 'Partner (+1)', 'Added by guest',
    'Welcome', 'Wedding', 'Lunch', 'Menu', 'Diet', 'Arrival', 'Departure', 'Staying', 'Shuttle', 'Needs help', 'Contact', 'Last reply'];
  const lines = rows.map((r) => csvRow([
    r.invitation, r.lang, r.side, r.grp, r.name, r.is_child ? 'yes' : '', r.age, r.is_plus_one ? 'yes' : '', r.added_by_guest ? 'yes' : '',
    yn(r.att_welcome as number | null), yn(r.att_wedding as number | null), yn(r.att_lunch as number | null), r.menu, r.diet,
    r.arrival, r.departure, r.staying, r.shuttle ? 'yes' : '', r.need_help ? 'yes' : '', r.contact, r.updated_at,
  ]));
  return new Response('﻿' + [csvRow(header), ...lines].join('\r\n'), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="guests-${new Date().toISOString().slice(0, 10)}.csv"`,
      'Cache-Control': 'no-store',
    },
  });
};
