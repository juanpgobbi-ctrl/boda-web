import { readCookie, verifySession, type Session } from './session';
import { phaseFor, type Phase } from './validate';

export interface Env {
  DB: D1Database;
  SESSION_SECRET: string;   // wrangler secret, ≥ 32 chars
  LINK_SECRET: string;      // wrangler secret, ≥ 32 chars: signs the personal invitation links
  IP_SALT: string;          // wrangler secret
  PUBLIC_ORIGIN?: string;   // "https://<domain>": printed links and QR codes always use it, wherever the admin is opened
  ACCESS_TEAM?: string;     // Cloudflare Access team name (<team>.cloudflareaccess.com) protecting /admin
  ACCESS_AUD?: string;      // Access application audience tag
  ADMIN_EMAILS?: string;    // comma-separated emails allowed in the admin area
  ADMIN_DEV?: string;       // "true" only in .dev.vars: admin without Access, and only on localhost
  RSVP_DEADLINE?: string;   // "2028-04-15": the wedding part
  EXTRAS_DEADLINE?: string; // "2028-05-25": welcome, lunch and trip parts
  GIFT_HOLDER?: string;     // gated gift details, set as secrets
  GIFT_IBAN?: string;
  GIFT_BIC?: string;
  BREVO_API_KEY?: string;   // email service; without it replies are saved but no email goes out
  MAIL_FROM?: string;       // sender address verified in Brevo
  MAIL_TO?: string;         // comma-separated: where every reply is sent
  EVENT_DETAILS?: string;   // JSON with exact addresses, served only to guests
}

export const MAX_BODY = 16 * 1024;

export function json(data: unknown, status = 200, headers: HeadersInit = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers },
  });
}

export const error = (code: string, status: number) => json({ error: code }, status);

/** Rejects cross-site POSTs (defence in depth on top of SameSite=Strict). */
export function sameOrigin(request: Request): boolean {
  const origin = request.headers.get('Origin');
  if (!origin) return false;
  return origin === new URL(request.url).origin;
}

export async function readJson<T>(request: Request): Promise<T | null> {
  const len = Number(request.headers.get('Content-Length') ?? '0');
  if (len > MAX_BODY) return null;
  if (!(request.headers.get('Content-Type') ?? '').startsWith('application/json')) return null;
  const text = await request.text();
  if (text.length > MAX_BODY) return null;
  try { return JSON.parse(text) as T; } catch { return null; }
}

/** The signed-in invitation, or null. A session from an older link version no longer counts. */
export async function currentSession(request: Request, env: Env): Promise<Session | null> {
  const s = await verifySession(readCookie(request), env.SESSION_SECRET);
  if (!s) return null;
  const row = await env.DB.prepare('SELECT link_version FROM households WHERE id = ?').bind(s.id).first<{ link_version: number }>();
  return row && row.link_version === s.version ? s : null;
}

export async function currentHousehold(request: Request, env: Env): Promise<number | null> {
  return (await currentSession(request, env))?.id ?? null;
}

export const LOCALES = ['en', 'es', 'ro', 'de'] as const;
export type Locale = (typeof LOCALES)[number];
export const isLocale = (v: unknown): v is Locale => LOCALES.includes(v as Locale);

export const DEFAULT_RSVP_DEADLINE = '2028-04-15';
export const DEFAULT_EXTRAS_DEADLINE = '2028-05-25';

export function deadlines(env: Env) {
  return { rsvp: env.RSVP_DEADLINE ?? DEFAULT_RSVP_DEADLINE, extras: env.EXTRAS_DEADLINE ?? DEFAULT_EXTRAS_DEADLINE };
}

/** Deadlines count in Timișoara time (UTC+3 in spring), so a reply at 23:30 local still counts. */
export function currentPhase(env: Env, now = new Date()): Phase {
  const local = new Date(now.getTime() + 3 * 3600_000).toISOString().slice(0, 10);
  const d = deadlines(env);
  return phaseFor(local, d.rsvp, d.extras);
}
