import { describe, expect, it } from 'vitest';
import { readCookie, sessionCookie, signSession, verifySession, SESSION_DAYS } from '../functions/_lib/session';

const SECRET = 'a'.repeat(32);
const NOW = Date.UTC(2028, 0, 1);

describe('session cookie', () => {
  it('verifies a token it signed', async () => {
    const token = await signSession(42, SECRET, NOW);
    expect(await verifySession(token, SECRET, NOW)).toBe(42);
  });
  it('rejects a forged household id', async () => {
    const token = await signSession(42, SECRET, NOW);
    const forged = token.replace(/^42\./, '43.');
    expect(await verifySession(forged, SECRET, NOW)).toBeNull();
  });
  it('rejects another secret, garbage and an expired token', async () => {
    const token = await signSession(42, SECRET, NOW);
    expect(await verifySession(token, 'b'.repeat(32), NOW)).toBeNull();
    expect(await verifySession('42.999.abc', SECRET, NOW)).toBeNull();
    expect(await verifySession('', SECRET, NOW)).toBeNull();
    expect(await verifySession(token, SECRET, NOW + (SESSION_DAYS + 1) * 86400_000)).toBeNull();
  });
  it('refuses a missing or short secret', async () => {
    await expect(signSession(1, 'short')).rejects.toThrow();
  });
  it('sets a hardened cookie and reads it back', async () => {
    const token = await signSession(7, SECRET, NOW);
    const header = sessionCookie(token);
    expect(header).toMatch(/^__Host-inv=/);
    for (const attr of ['HttpOnly', 'Secure', 'SameSite=Strict', 'Path=/']) expect(header).toContain(attr);
    const req = new Request('https://x.test/', { headers: { Cookie: `other=1; __Host-inv=${token}` } });
    expect(readCookie(req)).toBe(token);
  });
});
