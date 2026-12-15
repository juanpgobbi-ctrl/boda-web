// Brute-force protection for code entry: Turnstile + failed attempts per (salted, hashed) IP.
import { sha256Hex } from './codes';
import type { Env } from './http';

export const WINDOW_SEC = 15 * 60;
export const MAX_FAILS = 8;

export function ipHash(request: Request, env: Env): Promise<string> {
  const ip = request.headers.get('CF-Connecting-IP') ?? 'unknown';
  return sha256Hex(`${env.IP_SALT}:${ip}`);
}

export async function isLimited(db: D1Database, ip: string, now = Date.now()): Promise<boolean> {
  const since = Math.floor(now / 1000) - WINDOW_SEC;
  const row = await db.prepare('SELECT COUNT(*) AS n FROM attempts WHERE ip_hash = ? AND ts > ?').bind(ip, since).first<{ n: number }>();
  return (row?.n ?? 0) >= MAX_FAILS;
}

export async function recordFailure(db: D1Database, ip: string, now = Date.now()): Promise<void> {
  const ts = Math.floor(now / 1000);
  await db.batch([
    db.prepare('INSERT INTO attempts (ip_hash, ts) VALUES (?, ?)').bind(ip, ts),
    db.prepare('DELETE FROM attempts WHERE ts < ?').bind(ts - 86400),
  ]);
}

export async function verifyTurnstile(token: unknown, request: Request, env: Env): Promise<boolean> {
  if (typeof token !== 'string' || !token || token.length > 2048) return false;
  const form = new FormData();
  form.append('secret', env.TURNSTILE_SECRET);
  form.append('response', token);
  const ip = request.headers.get('CF-Connecting-IP');
  if (ip) form.append('remoteip', ip);
  try {
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: form });
    const data = (await res.json()) as { success?: boolean };
    return data.success === true;
  } catch {
    return false;
  }
}
