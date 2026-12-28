// Notification email to us for every part a guest sends. Sent through Brevo (France). Plain text, so nothing a guest
// writes can become HTML. The reply is already saved when this runs: a failed email never loses an answer.
import type { Env } from './http';
import type { Part } from './validate';

export interface MailPerson { name: string | null; is_child: number; age: number | null; is_plus_one: number; att_welcome: number | null; att_wedding: number | null; att_lunch: number | null; menu: string | null; diet: string | null }
export interface MailReply { arrival: string | null; departure: string | null; staying: string | null; need_help: number; shuttle: number; contact: string | null; song: string | null; message: string | null }

const PART: Record<Part, string> = { wedding: 'Boda', welcome: 'Noche de bienvenida', lunch: 'Domingo', trip: 'Viaje' };
const MENU: Record<string, string> = { standard: 'estándar', vegetarian: 'vegetariano', vegan: 'vegano', kids: 'infantil' };
const dmy = (iso: string | null) => (iso ? iso.split('-').reverse().join('.') : 'sin fecha');
const oneLine = (s: string) => s.replace(/\s+/g, ' ').trim();

export function composeMail(household: string, part: Part, people: MailPerson[], reply: MailReply | null, sent: Part[], invited: Part[]) {
  const who = (p: MailPerson) => `${p.name ?? '?'}${p.is_child ? ` (niño/a${p.age !== null ? `, ${p.age} años` : ''})` : p.is_plus_one ? ' (pareja)' : ''}`;
  const lines: string[] = [];
  let headline = 'datos del viaje';
  if (part === 'trip') {
    lines.push(`Llegada: ${dmy(reply?.arrival ?? null)}`, `Salida: ${dmy(reply?.departure ?? null)}`, `Se aloja en: ${reply?.staying ?? 'no lo dijo'}`,
      `Usa el traslado del sábado: ${reply?.shuttle ? 'sí' : 'no'}`, `Quiere ayuda con el alojamiento: ${reply?.need_help ? 'sí' : 'no'}`);
  } else {
    const yes = people.filter((p) => p[`att_${part}`] === 1);
    const no = people.filter((p) => p[`att_${part}`] === 0);
    headline = yes.length === 0 ? 'no vienen' : yes.length === 1 ? 'viene 1' : `vienen ${yes.length}`;
    lines.push(`Vienen (${yes.length}):`);
    for (const p of yes) {
      const food = part === 'wedding' ? `, menú ${MENU[p.menu ?? ''] ?? 'sin elegir'}${p.diet ? `, alergias o restricciones: ${p.diet}` : ''}` : '';
      lines.push(`  ${who(p)}${food}`);
    }
    if (no.length) lines.push('', `No vienen (${no.length}):`, ...no.map((p) => `  ${who(p)}`));
    if (part === 'wedding') {
      if (reply?.contact) lines.push('', `Contacto: ${reply.contact}`);
      if (reply?.song) lines.push(`Canción: ${reply.song}`);
      if (reply?.message) lines.push('', 'Mensaje:', reply.message);
    }
  }
  const pending = invited.filter((p) => !sent.includes(p));
  lines.push('', pending.length ? `Falta que confirmen: ${pending.map((p) => PART[p]).join(', ')}.` : 'Ya confirmaron todo.',
    'Para que puedan cambiar algo, reabrí esa parte en la lista de invitados.');
  return { subject: oneLine(`${PART[part]}: ${household}, ${headline}`).slice(0, 200), text: `${household}\n${PART[part]}\n\n${lines.join('\n')}\n` };
}

export async function sendMail(env: Env, mail: { subject: string; text: string }): Promise<boolean> {
  if (!env.BREVO_API_KEY || !env.MAIL_FROM || !env.MAIL_TO) return false; // not set up yet
  const to = env.MAIL_TO.split(',').map((e) => e.trim()).filter(Boolean).map((email) => ({ email }));
  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': env.BREVO_API_KEY, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ sender: { name: 'Web del casamiento', email: env.MAIL_FROM }, to, subject: mail.subject, textContent: mail.text }),
  }).catch(() => null);
  if (!res?.ok) console.error('mail not sent', res?.status ?? 'network'); // never log the content
  return Boolean(res?.ok);
}
