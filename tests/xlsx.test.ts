import { describe, expect, it } from 'vitest';
import { strFromU8, unzipSync } from 'fflate';
import { guestWorkbook, type XHousehold } from '../src/scripts/guest-xlsx';
import { colName } from '../src/scripts/xlsx';

const person = (name: string, extra: Partial<XHousehold['people'][number]> = {}) => ({
  name, isChild: false, age: null, isPlusOne: false, addedByGuest: false,
  attends: { welcome: null, wedding: null, lunch: null }, menu: null, diet: null, ...extra,
});
const household = (name: string, people: XHousehold['people'], reply = true): XHousehold => ({
  name, lang: 'es', side: 'J', group: 'AR', plusOne: false, events: { welcome: true, wedding: true, lunch: false },
  code: 'ABC-DEF', qrLink: 'https://x.test/i/1-abc?c=ABCDEF', people,
  reply: reply ? { updatedAt: '2028-03-01 10:00:00', arrival: '2028-06-08', departure: null, staying: null, needHelp: false, shuttle: true, contact: null, song: null, message: '=cmd|1' } : null,
});

describe('guest workbook', () => {
  const hs = [
    household('Ana & Pablo', [
      person('Ana', { attends: { welcome: true, wedding: true, lunch: null }, menu: 'vegetarian' }),
      person('Pablo', { attends: { welcome: null, wedding: false, lunch: null } }),
      person('Juli', { isChild: true, age: 5, addedByGuest: true, attends: { welcome: null, wedding: true, lunch: null }, menu: 'kids' }),
    ]),
    household('Lena', [person('Lena')], false),
  ];
  const files = unzipSync(guestWorkbook(hs));
  const guests = strFromU8(files['xl/worksheets/sheet1.xml']);
  const summary = strFromU8(files['xl/worksheets/sheet2.xml']);

  it('is a complete package', () => {
    for (const f of ['[Content_Types].xml', '_rels/.rels', 'xl/workbook.xml', 'xl/styles.xml', 'xl/_rels/workbook.xml.rels']) expect(files[f]).toBeDefined();
  });
  it('has one row per person, a frozen header and a filter over all columns', () => {
    expect(guests.match(/<row /g)).toHaveLength(5);
    expect(guests).toContain('<autoFilter ref="A1:Z5"/>');
    expect(guests).toContain('state="frozen"');
  });
  it('keeps guest text as text, never a formula', () => {
    expect(guests).toContain('=cmd|1');
    expect(guests).not.toMatch(/<f>[^<]*cmd/);
  });
  it('counts menus and children with formulas and cached values', () => {
    expect(summary).toMatch(/COUNTIFS\(Guests!\$N:\$N,&quot;Vegetarian&quot;\)<\/f><v>1</);
    expect(summary).toMatch(/&quot;Child&quot;\)<\/f><v>1</);
    expect(summary).toMatch(/"Wedding: no answer yet"|no answer yet/);
  });
  it('names columns past Z', () => {
    expect(colName(25)).toBe('Z');
    expect(colName(26)).toBe('AA');
  });
});
