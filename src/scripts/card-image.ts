// The invitation card as an image (PNG): previewed in the admin, downloaded, shared on WhatsApp and printed.
// Two QR codes: the public website (same for everyone, any time) and the personal one to confirm.
// The whole layout lives in this file. A6 landscape at 10 px/mm (1480 × 1050 px).
import { encode } from 'uqr';

export interface CardData {
  name: string; siteLink: string; replyLink: string;
  text: { for: string; site: string; reply: string; city: string; date: string };
}

const W = 1480, H = 1050, PAD = 90, QR = 300;

function tokens() {
  const css = getComputedStyle(document.documentElement);
  const v = (name: string, fallback: string) => css.getPropertyValue(name).trim() || fallback;
  return {
    bg: v('--bg', '#e2dcd0'), ink: v('--ink', '#232b33'), muted: v('--muted', '#505a63'), blue: v('--blue', '#465b6e'), olive: v('--olive', '#71713b'),
    display: v('--font-display', 'Georgia, serif'), hand: v('--font-hand', 'cursive'), text: v('--font-text', 'system-ui, sans-serif'),
  };
}

function drawQr(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, color: string) {
  const { data, size: n } = encode(text, { ecc: 'M', border: 0 });
  const m = size / n;
  ctx.fillStyle = color;
  data.forEach((row, j) => row.forEach((on, i) => { if (on) ctx.fillRect(Math.floor(x + i * m), Math.floor(y + j * m), Math.ceil(m), Math.ceil(m)); }));
}

export async function renderCard(d: CardData): Promise<HTMLCanvasElement> {
  const t = tokens();
  await Promise.all([`400 60px ${t.display}`, `400 60px ${t.hand}`, `400 30px ${t.text}`, `600 30px ${t.text}`].map((f) => document.fonts.load(f, 'aăș').catch(() => null)));
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = t.bg; ctx.fillRect(0, 0, W, H);

  // Our names, handwritten, with the olive "+"
  ctx.font = `400 104px ${t.hand}`;
  let x = PAD;
  for (const [word, color] of [['Juan ', t.ink], ['+ ', t.olive], ['Andreea', t.ink]]) { ctx.fillStyle = color; ctx.fillText(word, x, 190); x += ctx.measureText(word).width; }
  ctx.font = `400 34px ${t.text}`; ctx.fillStyle = t.muted;
  ctx.fillText(d.text.date, PAD, 262); ctx.fillText(d.text.city, PAD, 308);

  // Who it is for; long names get smaller until they fit
  const y = H - PAD;
  const room = W - PAD * 2 - QR * 2 - 70 - 60;
  ctx.fillText(d.text.for, PAD, y - 230);
  let size = 72;
  let lines: string[] = [];
  do {
    ctx.font = `400 ${size}px ${t.display}`;
    lines = [];
    for (const word of d.name.split(/\s+/)) {
      const last = lines[lines.length - 1];
      if (last !== undefined && ctx.measureText(`${last} ${word}`).width <= room) lines[lines.length - 1] = `${last} ${word}`;
      else lines.push(word);
    }
    size -= 4;
  } while (size > 32 && (lines.length > 3 || lines.some((l) => ctx.measureText(l).width > room)));
  ctx.fillStyle = t.blue;
  lines.forEach((l, i) => ctx.fillText(l, PAD, y - 230 + 24 + (i + 1) * (size + 6)));

  // The two QR codes, each with its label above
  ([[d.siteLink, d.text.site], [d.replyLink, d.text.reply]] as const).forEach(([link, label], i) => {
    const qx = W - PAD - QR - (1 - i) * (QR + 70);
    ctx.font = `${i ? 600 : 400} 30px ${t.text}`; ctx.fillStyle = t.ink;
    ctx.fillText(label, qx, y - QR - 28);
    drawQr(ctx, link, qx, y - QR, QR, t.ink);
  });
  return canvas;
}

export const toPng = (canvas: HTMLCanvasElement) =>
  new Promise<Blob>((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error('png'))), 'image/png'));

export const cardFileName = (name: string) =>
  `invitation-${name.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'guest'}.png`;
