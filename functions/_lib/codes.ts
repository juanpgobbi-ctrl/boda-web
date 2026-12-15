// Invitation codes: 6 characters from an alphabet without look-alikes (no 0/O, 1/I/L, U/V).
export const ALPHABET = '23456789ABCDEFGHJKMNPQRSTWXYZ';
export const CODE_LENGTH = 6;

/** Uppercase, drop spaces/dashes, map common look-alikes. Returns null if not a valid code. */
export function normalizeCode(input: unknown): string | null {
  if (typeof input !== 'string' || input.length > 20) return null;
  const cleaned = input
    .toUpperCase()
    .replace(/[\s\-_.]/g, '')
    .replace(/O/g, '0')
    .replace(/[IL]/g, '1');
  // After mapping, 0 and 1 are not in the alphabet, so a typo with them is rejected cleanly.
  if (cleaned.length !== CODE_LENGTH) return null;
  for (const ch of cleaned) if (!ALPHABET.includes(ch)) return null;
  return cleaned;
}

/** Cryptographically random code (rejection sampling, no modulo bias). */
export function generateCode(rand: (n: number) => Uint8Array = (n) => crypto.getRandomValues(new Uint8Array(n))): string {
  const limit = 256 - (256 % ALPHABET.length);
  let out = '';
  while (out.length < CODE_LENGTH) {
    for (const b of rand(CODE_LENGTH * 2)) {
      if (b < limit && out.length < CODE_LENGTH) out += ALPHABET[b % ALPHABET.length];
    }
  }
  return out;
}

export function formatCode(code: string): string {
  return `${code.slice(0, 3)}-${code.slice(3)}`;
}

export async function sha256Hex(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Hash stored in D1. A server-side pepper makes a leaked table useless without the secret. */
export function hashCode(code: string, pepper: string): Promise<string> {
  return sha256Hex(`${pepper}:${code}`);
}
