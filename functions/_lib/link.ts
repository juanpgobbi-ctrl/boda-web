// Personal invitation links: /i/<id in base 36>-<signature>. Nothing secret is stored: the signature is an
// HMAC of the invitation id and its link version, so the admin page can show the link again at any time,
// and a new version makes the old link (and every session opened with it) stop working.
import { hmac, safeEqual } from './session';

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
