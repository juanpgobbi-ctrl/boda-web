// Signed session cookie: "<householdId>.<linkVersion>.<canEdit 0|1>.<expiresEpochSec>.<hmac>". HttpOnly, Secure,
// SameSite=Strict. The personal link alone gives a view session; with the invitation code it can also save replies.
// The link version is part of the session, so a new link for an invitation also signs out old sessions.
export const COOKIE = '__Host-inv';
export const SESSION_DAYS = 60;

const enc = new TextEncoder();

export async function hmac(secret: string, data: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(data)));
  return btoa(String.fromCharCode(...sig)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export interface Session { id: number; version: number; canEdit: boolean }

export async function signSession(id: number, version: number, canEdit: boolean, secret: string, now = Date.now()): Promise<string> {
  if (!secret || secret.length < 32) throw new Error('SESSION_SECRET missing or too short');
  const exp = Math.floor(now / 1000) + SESSION_DAYS * 86400;
  const payload = `${id}.${version}.${canEdit ? 1 : 0}.${exp}`;
  return `${payload}.${await hmac(secret, payload)}`;
}

export async function verifySession(token: string | null | undefined, secret: string, now = Date.now()): Promise<Session | null> {
  if (!token || !secret) return null;
  const parts = token.split('.');
  if (parts.length !== 5) return null;
  const [id, version, edit, exp, sig] = parts;
  if (!/^\d{1,9}$/.test(id) || !/^\d{1,6}$/.test(version) || !/^[01]$/.test(edit) || !/^\d{1,12}$/.test(exp)) return null;
  if (Number(exp) * 1000 < now) return null;
  const expected = await hmac(secret, `${id}.${version}.${edit}.${exp}`);
  return safeEqual(sig, expected) ? { id: Number(id), version: Number(version), canEdit: edit === '1' } : null;
}

export function readCookie(request: Request, name = COOKIE): string | null {
  const header = request.headers.get('Cookie') ?? '';
  for (const part of header.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return v.join('=');
  }
  return null;
}

export function sessionCookie(token: string): string {
  return `${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${SESSION_DAYS * 86400}`;
}

export function clearCookie(): string {
  return `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;
}

/** First-visit language, chosen by us per invitation; the guest can change it with the language menu. */
export function langCookie(lang: string): string {
  return `lang=${lang}; Path=/; Secure; SameSite=Lax; Max-Age=${365 * 86400}`;
}
