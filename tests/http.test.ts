import { describe, expect, it } from 'vitest';
import { currentPhase, readJson, sameOrigin, type Env } from '../functions/_lib/http';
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

describe('currentPhase', () => {
  const env = { RSVP_DEADLINE: '2028-04-15', EXTRAS_DEADLINE: '2028-05-25' } as Env;
  it('uses Timișoara time for the deadlines', () => {
    expect(currentPhase(env, new Date('2028-04-15T20:59:00Z'))).toBe('open');   // 23:59 local
    expect(currentPhase(env, new Date('2028-04-15T21:01:00Z'))).toBe('extras'); // 00:01 local
    expect(currentPhase(env, new Date('2028-05-25T20:00:00Z'))).toBe('extras');
    expect(currentPhase(env, new Date('2028-05-25T21:30:00Z'))).toBe('closed');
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
