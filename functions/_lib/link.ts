// Personal invitation links: /i/<id in base 36>-<signature>. Nothing secret is stored: the signature is an
// HMAC of the invitation id and its link version, so the admin page can show the link again at any time,
// and a new version makes the old link (and every session opened with it) stop working.
import { hmac, safeEqual } from './session';
import { CODE_ALPHABET, CODE_LENGTH } from './code-format';

const SIG_LENGTH = 22; // 132 bits of the HMAC: not guessable

async function signature(id: number, version: number, secret: string): Promise<string> {
  if (!secret || secret.length < 32) throw new Error('LINK_SECRET missing or too short');
  return (await hmac(secret, `link:${id}:${version}`)).slice(0, SIG_LENGTH);
}

export async function linkToken(id: number, version: number, secret: string): Promise<string> {
  return `${id.toString(36)}-${await signature(id, version, secret)}`;
}

/** Splits a token into the id it claims; the signature still has to be checked against that id's version. */
export function parseToken(token: string): { id: number; sig: string } | null {
  const m = /^([0-9a-z]{1,7})-([A-Za-z0-9_-]{22})$/.exec(token);
  if (!m) return null;
  const id = parseInt(m[1], 36);
  return Number.isSafeInteger(id) && id > 0 ? { id, sig: m[2] } : null;
}

export async function checkToken(sig: string, id: number, version: number, secret: string): Promise<boolean> {
  return safeEqual(sig, await signature(id, version, secret));
}

// The invitation code is derived the same way (another HMAC label), so it is never stored either and the
// admin page can print it. It is needed to save or change a reply, not to see the site.

export async function invitationCode(id: number, version: number, secret: string): Promise<string> {
  if (!secret || secret.length < 32) throw new Error('LINK_SECRET missing or too short');
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const bytes = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`code:${id}:${version}`)));
  let out = '';
  for (let i = 0; out.length < CODE_LENGTH; i++) {
    if (i >= bytes.length) throw new Error('code derivation ran out of bytes'); // ~never: needs 27 rejections
    if (bytes[i] >= 29 * 8) continue; // rejection sampling: 232 = 8 × 29, no bias
    out += CODE_ALPHABET[bytes[i] % 29];
  }
  return out;
}

export async function checkCode(code: string, id: number, version: number, secret: string): Promise<boolean> {
  return safeEqual(code, await invitationCode(id, version, secret));
}
