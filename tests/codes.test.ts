import { describe, expect, it } from 'vitest';
import { ALPHABET, CODE_LENGTH, formatCode, generateCode, hashCode, normalizeCode } from '../functions/_lib/codes';

describe('normalizeCode', () => {
  it('accepts lowercase, spaces and dashes', () => {
    expect(normalizeCode(' k7m-q4p ')).toBe('K7MQ4P');
  });
  it('rejects wrong length, look-alike digits and non-strings', () => {
    expect(normalizeCode('K7MQ4')).toBeNull();
    expect(normalizeCode('K7MQ4PX')).toBeNull();
    expect(normalizeCode('K0MQ4P')).toBeNull(); // 0 is not in the alphabet
    expect(normalizeCode('KOMQ4P')).toBeNull(); // O maps to 0, rejected cleanly
    expect(normalizeCode(123456)).toBeNull();
    expect(normalizeCode('x'.repeat(50))).toBeNull();
  });
});

describe('generateCode', () => {
  it('only uses the unambiguous alphabet and round-trips through normalize', () => {
    for (let i = 0; i < 500; i++) {
      const code = generateCode();
      expect(code).toHaveLength(CODE_LENGTH);
      for (const ch of code) expect(ALPHABET).toContain(ch);
      expect(normalizeCode(formatCode(code).toLowerCase())).toBe(code);
    }
  });
  it('skips bytes above the rejection limit (no modulo bias)', () => {
    let call = 0;
    const rand = (n: number) => new Uint8Array(n).fill(call++ === 0 ? 255 : 0);
    expect(generateCode(rand)).toBe(ALPHABET[0].repeat(CODE_LENGTH));
  });
});

describe('hashCode', () => {
  it('depends on the pepper', async () => {
    const a = await hashCode('K7MQ4P', 'pepper-a');
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(await hashCode('K7MQ4P', 'pepper-b')).not.toBe(a);
  });
});
