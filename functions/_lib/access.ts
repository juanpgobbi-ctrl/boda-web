// Admin authentication. In production /admin and /api/admin sit behind Cloudflare Access (login by email
// one-time code); this module checks the Access JWT on every request as a second lock, and that the email is
// one of ADMIN_EMAILS. Local development: ADMIN_DEV=true in .dev.vars, honoured only on localhost.
import type { Env } from './http';

export interface Jwk { kid: string; kty: string; n: string; e: string; alg?: string }
export type KeyFetcher = (team: string) => Promise<Jwk[]>;

const b64urlToBytes = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4)), (c) => c.charCodeAt(0));
const b64urlJson = (s: string) => JSON.parse(new TextDecoder().decode(b64urlToBytes(s)));

let cache: { team: string; keys: Jwk[]; at: number } | null = null;
export const fetchAccessKeys: KeyFetcher = async (team) => {
  if (cache && cache.team === team && Date.now() - cache.at < 3600_000) return cache.keys;
  const res = await fetch(`https://${team}.cloudflareaccess.com/cdn-cgi/access/certs`);
  if (!res.ok) throw new Error(`Access certs: ${res.status}`);
  const keys = ((await res.json()) as { keys: Jwk[] }).keys;
  cache = { team, keys, at: Date.now() };
  return keys;
};

/** Returns the admin's email if the Access JWT is valid for this app, else null. */
export async function verifyAccessJwt(
  jwt: string, team: string, aud: string, allowed: string[], getKeys: KeyFetcher = fetchAccessKeys, now = Date.now(),
): Promise<string | null> {
  const parts = jwt.split('.');
  if (parts.length !== 3) return null;
  try {
    const header = b64urlJson(parts[0]);
    const payload = b64urlJson(parts[1]);
    if (header.alg !== 'RS256') return null;
    const jwk = (await getKeys(team)).find((k) => k.kid === header.kid);
    if (!jwk) return null;
    const key = await crypto.subtle.importKey('jwk', { kty: jwk.kty, n: jwk.n, e: jwk.e, alg: 'RS256', ext: true },
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64urlToBytes(parts[2]), new TextEncoder().encode(`${parts[0]}.${parts[1]}`));
    if (!ok) return null;
    const auds: string[] = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
    if (!auds.includes(aud)) return null;
    if (payload.iss !== `https://${team}.cloudflareaccess.com`) return null;
    if (typeof payload.exp !== 'number' || payload.exp * 1000 < now) return null;
    const email = String(payload.email ?? '').toLowerCase();
    return allowed.includes(email) ? email : null;
  } catch {
    return null;
  }
}

const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]'];

export async function adminEmail(request: Request, env: Env): Promise<string | null> {
  const host = new URL(request.url).hostname;
  if (env.ADMIN_DEV === 'true' && LOCAL_HOSTS.includes(host)) return 'dev@localhost';
  const jwt = request.headers.get('Cf-Access-Jwt-Assertion');
  if (!jwt || !env.ACCESS_TEAM || !env.ACCESS_AUD || !env.ADMIN_EMAILS) return null;
  const allowed = env.ADMIN_EMAILS.split(',').map((e) => e.trim().toLowerCase()).filter(Boolean);
  return verifyAccessJwt(jwt, env.ACCESS_TEAM, env.ACCESS_AUD, allowed);
}
