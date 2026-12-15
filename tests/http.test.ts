import { describe, expect, it } from 'vitest';
import { isClosed, readJson, sameOrigin, type Env } from '../functions/_lib/http';
import { pickLocale } from '../functions/index';

describe('sameOrigin', () => {
  it('accepts only the exact origin', () => {
    const req = (origin?: string) => new Request('https://wedding.test/api/rsvp', { method: 'POST', headers: origin ? { Origin: origin } : {} });
    expect(sameOrigin(req('https://wedding.test'))).toBe(true);
    expect(sameOrigin(req('https://evil.test'))).toBe(false);
    expect(sameOrigin(req())).toBe(false);
  });
});

describe('readJson', () => {
  it('rejects wrong content type, bad JSON and oversized bodies', async () => {
    const mk = (body: string, type = 'application/json') => new Request('https://x.test/', { method: 'POST', body, headers: { 'Content-Type': type } });
    expect(await readJson(mk('{"a":1}'))).toEqual({ a: 1 });
    expect(await readJson(mk('{"a":1}', 'text/plain'))).toBeNull();
    expect(await readJson(mk('{oops'))).toBeNull();
    expect(await readJson(mk(JSON.stringify({ a: 'x'.repeat(20000) })))).toBeNull();
  });
});

describe('isClosed', () => {
  const env = { RSVP_DEADLINE: '2028-04-15' } as Env;
  it('is open on the deadline day and closed after', () => {
    expect(isClosed(env, new Date('2028-04-15T22:00:00Z'))).toBe(false);
    expect(isClosed(env, new Date('2028-04-16T00:00:01Z'))).toBe(true);
  });
});

describe('pickLocale', () => {
  it('follows Accept-Language with q-values and falls back to English', () => {
    expect(pickLocale('ro-RO,ro;q=0.9,en;q=0.8')).toBe('ro');
    expect(pickLocale('fr-FR,de;q=0.7,es;q=0.9')).toBe('es');
    expect(pickLocale('fr-FR')).toBe('en');
    expect(pickLocale(null)).toBe('en');
  });
});
