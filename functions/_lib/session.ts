// Signed session cookie: "<householdId>.<expiresEpochSec>.<hmac>". HttpOnly, Secure, SameSite=Strict.
export const COOKIE = '__Host-inv';
export const SESSION_DAYS = 60;

const enc = new TextEncoder();

async function hmac(secret: string, data: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(data)));
  return btoa(String.fromCharCode(...sig)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function signSession(householdId: number, secret: string, now = Date.now()): Promise<string> {
  if (!secret || secret.length < 32) throw new Error('SESSION_SECRET missing or too short');
  const exp = Math.floor(now / 1000) + SESSION_DAYS * 86400;
  const payload = `${householdId}.${exp}`;
  return `${payload}.${await hmac(secret, payload)}`;
}

export async function verifySession(token: string | null | undefined, secret: string, now = Date.now()): Promise<number | null> {
  if (!token || !secret) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [id, exp, sig] = parts;
  if (!/^\d{1,9}$/.test(id) || !/^\d{1,12}$/.test(exp)) return null;
  if (Number(exp) * 1000 < now) return null;
  const expected = await hmac(secret, `${id}.${exp}`);
  return safeEqual(sig, expected) ? Number(id) : null;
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
