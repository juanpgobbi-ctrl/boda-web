import { describe, expect, it } from 'vitest';
import { checkKind, csvCell, validateHousehold } from '../functions/_lib/admin';
import { verifyAccessJwt, type Jwk } from '../functions/_lib/access';

const base = { name: 'Tío Carlos y Marta', lang: 'es', events: { wedding: true }, people: [{ name: 'Carlos' }, { name: 'Marta' }] };

describe('validateHousehold', () => {
  it('accepts a normal invitation and cleans it', () => {
    const r = validateHousehold({ ...base, intro: '  Hola!\r\nLos esperamos.  ', side: 'J', plusOne: true, people: [{ name: ' Carlos ' }, { name: 'Lu', isChild: true, id: 7 }] });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.intro).toBe('Hola!\nLos esperamos.');
    expect(r.value.people).toEqual([{ id: null, name: 'Carlos', isChild: false }, { id: 7, name: 'Lu', isChild: true }]);
    expect(r.value.events).toEqual({ welcome: false, wedding: true, lunch: false });
  });
  it('rejects missing name, unknown language, no events, no people and repeated ids', () => {
    expect(validateHousehold({ ...base, name: ' ' })).toEqual({ ok: false, error: 'name' });
    expect(validateHousehold({ ...base, lang: 'fr' })).toEqual({ ok: false, error: 'lang' });
    expect(validateHousehold({ ...base, events: {} })).toEqual({ ok: false, error: 'events' });
    expect(validateHousehold({ ...base, people: [] })).toEqual({ ok: false, error: 'people' });
    expect(validateHousehold({ ...base, people: [{ name: '' }] })).toEqual({ ok: false, error: 'personName' });
    expect(validateHousehold({ ...base, people: [{ id: 3, name: 'A' }, { id: 3, name: 'B' }] })).toEqual({ ok: false, error: 'people' });
  });
});

describe('csvCell', () => {
  it('quotes and blocks spreadsheet formulas', () => {
    expect(csvCell('a "b"')).toBe('"a ""b"""');
    expect(csvCell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`);
    expect(csvCell(null)).toBe('""');
  });
});

describe('Cloudflare Access JWT', () => {
  const team = 'boda', aud = 'aud-tag', now = Date.UTC(2027, 0, 1);
  const b64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const enc = (o: object) => b64url(new TextEncoder().encode(JSON.stringify(o)));

  async function setup() {
    const pair = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
    const jwk = (await crypto.subtle.exportKey('jwk', pair.publicKey)) as Jwk;
    const keys = async () => [{ ...jwk, kid: 'k1' }];
    const sign = async (payload: object, kid = 'k1') => {
      const head = enc({ alg: 'RS256', kid });
      const body = enc(payload);
      const sig = new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', pair.privateKey, new TextEncoder().encode(`${head}.${body}`)));
      return `${head}.${body}.${b64url(sig)}`;
    };
    return { keys, sign };
  }
  const good = { aud: [aud], iss: `https://${team}.cloudflareaccess.com`, exp: now / 1000 + 600, email: 'Juan@Example.com' };

  it('accepts a valid token for an allowed email', async () => {
    const { keys, sign } = await setup();
    expect(await verifyAccessJwt(await sign(good), team, aud, ['juan@example.com'], keys, now)).toBe('juan@example.com');
  });
  it('rejects other emails, audiences, issuers, expired and tampered tokens', async () => {
    const { keys, sign } = await setup();
    const allowed = ['juan@example.com'];
    expect(await verifyAccessJwt(await sign(good), team, aud, ['other@example.com'], keys, now)).toBeNull();
    expect(await verifyAccessJwt(await sign({ ...good, aud: ['x'] }), team, aud, allowed, keys, now)).toBeNull();
    expect(await verifyAccessJwt(await sign({ ...good, iss: 'https://evil.cloudflareaccess.com' }), team, aud, allowed, keys, now)).toBeNull();
    expect(await verifyAccessJwt(await sign({ ...good, exp: now / 1000 - 1 }), team, aud, allowed, keys, now)).toBeNull();
    expect(await verifyAccessJwt(await sign(good, 'unknown'), team, aud, allowed, keys, now)).toBeNull();
    const t = await sign(good);
    const [h, , s] = t.split('.');
    expect(await verifyAccessJwt(`${h}.${enc({ ...good, email: 'x@y.z' })}.${s}`, team, aud, allowed, keys, now)).toBeNull();
    expect(await verifyAccessJwt('garbage', team, aud, allowed, keys, now)).toBeNull();
  });
});

describe('checkKind: one person (+1 allowed) or a couple', () => {
  it('accepts one person with or without +1', () => {
    expect(checkKind(1, false)).toBeNull();
    expect(checkKind(1, true)).toBeNull();
  });
  it('accepts a couple without +1', () => expect(checkKind(2, false)).toBeNull());
  it('refuses a +1 on a couple', () => expect(checkKind(2, true)).toBe('plusOneCouple'));
  it('refuses no adult or more than two', () => {
    expect(checkKind(0, false)).toBe('kind');
    expect(checkKind(3, false)).toBe('kind');
  });
});
