// Invitation code format, shared by the server and the browser. 6 characters, no look-alikes (0/O, 1/I/L, U/V).
export const CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTWXYZ';
export const CODE_LENGTH = 6;

/** "k7m-q4p " → "K7MQ4P"; null if it cannot be a code. */
export function normalizeCode(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const s = input.toUpperCase().replace(/[\s\-.]/g, '');
  if (s.length !== CODE_LENGTH) return null;
  for (const ch of s) if (!CODE_ALPHABET.includes(ch)) return null;
  return s;
}

export const formatCode = (code: string) => `${code.slice(0, 3)}-${code.slice(3)}`;
