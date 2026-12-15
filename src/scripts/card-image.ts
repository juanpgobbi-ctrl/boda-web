// The invitation card as an image (PNG): previewed in the admin, downloaded, shared on WhatsApp and printed.
// Provisional design in the site's departures-board style; the whole layout lives in this one file.
// A6 landscape at 10 px/mm (1480 × 1050 px).
import { encode } from 'uqr';

export interface CardData {
  name: string; code: string; qrLink: string; shortLink: string;
  text: { for: string; scan: string; code: string; orOpen: string; city: string; date: string };
}

const W = 1480, H = 1050, STUB = 380, PAD = 64;

function tokens() {
  const css = getComputedStyle(document.documentElement);
  const v = (name: string, fallback: string) => css.getPropertyValue(name).trim() || fallback;
  return {
    bg: v('--bg', '#f4f2ec'), ink: v('--ink', '#16233a'), muted: v('--muted', '#5a6372'), paper: v('--paper', '#ffffff'),
    board: v('--board-bg', '#16233a'), amber: v('--board-ink', '#f0b847'), dim: v('--board-dim', '#9aa6b8'),
    display: v('--font-display', 'Georgia, serif'), text: v('--font-text', 'system-ui, sans-serif'),
  };
}

/** Writes text wrapped to maxWidth; returns the y below the last line. */
function wrap(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxWidth: number, lineHeight: number) {
  let line = '';
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > maxWidth) { ctx.fillText(line, x, y); y += lineHeight; line = word; } else line = next;
  }
  if (line) { ctx.fillText(line, x, y); y += lineHeight; }
  return y;
}

function drawQr(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, color: string) {
  const { data, size: n } = encode(text, { ecc: 'M', border: 2 });
  const m = size / n;
  ctx.fillStyle = color;
  data.forEach((row, j) => row.forEach((on, i) => { if (on) ctx.fillRect(Math.floor(x + i * m), Math.floor(y + j * m), Math.ceil(m), Math.ceil(m)); }));
}

const spaced = (ctx: CanvasRenderingContext2D, px: number) => { if ('letterSpacing' in ctx) (ctx as unknown as { letterSpacing: string }).letterSpacing = `${px}px`; };

export async function renderCard(d: CardData): Promise<HTMLCanvasElement> {
  const t = tokens();
  await Promise.all([`400 60px ${t.display}`, `400 30px ${t.text}`, `600 30px ${t.text}`].map((f) => document.fonts.load(f).catch(() => null)));
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  ctx.textBaseline = 'alphabetic';

  // Paper and stub
  ctx.fillStyle = t.bg; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = t.board; ctx.fillRect(0, 0, STUB, H);
  ctx.strokeStyle = t.bg; ctx.lineWidth = 4; ctx.setLineDash([14, 12]);
  ctx.beginPath(); ctx.moveTo(STUB, 0); ctx.lineTo(STUB, H); ctx.stroke(); ctx.setLineDash([]);

  // Stub: names, route, place and date
  ctx.font = `400 72px ${t.display}`;
  ctx.fillStyle = t.paper; ctx.fillText('Juan', 48, 130);
  ctx.fillStyle = t.amber; ctx.fillText('&', 48 + ctx.measureText('Juan ').width, 130);
  ctx.fillStyle = t.paper; ctx.fillText('Andreea', 48, 205);
  ctx.font = `600 27px ${t.text}`; spaced(ctx, 3); ctx.fillStyle = t.amber;
  ctx.fillText('BER · EZE · OTP', 48, 560); ctx.fillText('→ TSR', 48, 600); spaced(ctx, 0);
  ctx.font = `600 30px ${t.text}`; ctx.fillStyle = t.dim;
  wrap(ctx, `${d.text.city} · ${d.text.date}`, 48, H - 120, STUB - 96, 40);

  // Body
  const x = STUB + PAD, right = W - PAD, qrSize = 360;
  ctx.font = `600 30px ${t.text}`; ctx.fillStyle = t.muted; ctx.fillText(d.text.for, x, PAD + 40);
  ctx.font = `400 68px ${t.display}`; ctx.fillStyle = t.ink;
  let y = wrap(ctx, d.name, x, PAD + 120, right - x, 74);
  ctx.font = `400 34px ${t.text}`; ctx.fillStyle = t.ink;
  wrap(ctx, d.text.scan, x, y + 30, right - x - qrSize - 60, 46);

  drawQr(ctx, d.qrLink, right - qrSize, H - PAD - qrSize, qrSize, t.ink);

  // Code and short link, bottom left
  const linkText = `${d.text.orOpen} ${d.shortLink.replace(/^https?:\/\//, '')}`;
  ctx.font = `400 26px ${t.text}`; ctx.fillStyle = t.muted;
  y = H - PAD - 8; ctx.fillText(linkText, x, y);
  ctx.font = `600 76px ${t.text}`; spaced(ctx, 10); ctx.fillStyle = t.ink; ctx.fillText(d.code, x, y - 56); spaced(ctx, 0);
  ctx.font = `600 28px ${t.text}`; ctx.fillStyle = t.muted; ctx.fillText(d.text.code, x, y - 150);
  return canvas;
}

export const toPng = (canvas: HTMLCanvasElement) =>
  new Promise<Blob>((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error('png'))), 'image/png'));

export const cardFileName = (name: string) =>
  `invitation-${name.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'guest'}.png`;
