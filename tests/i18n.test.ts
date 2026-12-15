import { describe, expect, it } from 'vitest';
import en from '../src/i18n/en';
import es from '../src/i18n/es';
import ro from '../src/i18n/ro';
import de from '../src/i18n/de';

function shape(o: unknown, prefix = ''): string[] {
  if (Array.isArray(o)) return [`${prefix}[${o.length}]`, ...o.flatMap((v, i) => shape(v, `${prefix}[${i}]`))];
  if (o && typeof o === 'object') return Object.entries(o).flatMap(([k, v]) => shape(v, prefix ? `${prefix}.${k}` : k));
  return [prefix];
}

describe('translations', () => {
  it.each([['es', es], ['ro', ro], ['de', de]])('%s has exactly the English keys', (_, dict) => {
    expect(shape(dict).sort()).toEqual(shape(en).sort());
  });
  it('has no empty strings', () => {
    for (const d of [en, es, ro, de]) {
      const walk = (o: unknown): void => {
        if (typeof o === 'string') expect(o.trim()).not.toBe('');
        else if (o && typeof o === 'object') Object.values(o).forEach(walk);
      };
      walk(d);
    }
  });
});
