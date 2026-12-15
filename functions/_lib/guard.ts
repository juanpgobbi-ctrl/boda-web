// Brute-force protection for invitation links: failed attempts per (salted, hashed) IP.
import type { Env } from './http';

export const WINDOW_SEC = 15 * 60;
export const MAX_FAILS = 8;

export async function sha256Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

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
