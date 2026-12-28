import { describe, expect, it } from 'vitest';
import { checkToken, linkToken, parseToken } from '../functions/_lib/link';

const SECRET = 'k'.repeat(32);

describe('personal invitation links', () => {
  it('round-trips: the token names its invitation and checks against its version', async () => {
    const token = await linkToken(1234, 1, SECRET);
    const parsed = parseToken(token);
    expect(parsed?.id).toBe(1234);
    expect(await checkToken(parsed!.sig, 1234, 1, SECRET)).toBe(true);
  });
  it('a new link version makes the old link stop working', async () => {
    const old = parseToken(await linkToken(5, 1, SECRET))!;
    expect(await checkToken(old.sig, 5, 2, SECRET)).toBe(false);
  });
  it('a signature cannot be moved to another invitation or forged with another secret', async () => {
    const t = parseToken(await linkToken(5, 1, SECRET))!;
    expect(await checkToken(t.sig, 6, 1, SECRET)).toBe(false);
    expect(await checkToken(t.sig, 5, 1, 'x'.repeat(32))).toBe(false);
  });
  it('rejects malformed tokens', () => {
    for (const bad of ['', 'abc', '5-short', '0-' + 'a'.repeat(22), '5-' + 'a'.repeat(23), '../5-' + 'a'.repeat(22)]) {
      expect(parseToken(bad)).toBeNull();
    }
  });
  it('refuses a missing or short secret', async () => {
    await expect(linkToken(1, 1, 'short')).rejects.toThrow();
  });
});
