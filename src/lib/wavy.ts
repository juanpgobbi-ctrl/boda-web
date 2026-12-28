// Hand-drawn wavy frame, computed once at build time as a filled SVG path (the line gets thicker and thinner,
// as if drawn with a broad pen). Every side has a whole number of waves and every corner is a lobe.

export interface WavyOptions {
  amp?: number;    // wave height, in viewBox units
  wave?: number;   // approximate wave length
  thin?: number;   // thinnest and thickest line
  thick?: number;
  seed?: number;   // changes the small irregularities
}

type Pt = [number, number];

function centreLine(w: number, h: number, amp: number, wave: number, seed: number): Pt[] {
  const pts: Pt[] = [];
  let n = 0;
  const wobble = () => 1 + 0.16 * Math.sin(++n * 2.399 + seed * 1.7);
  const side = (len: number, at: (s: number, out: number) => Pt) => {
    const count = Math.max(2, Math.round(len / wave));
    // crests and troughs alternate; the corner itself is added by the caller
    for (let i = 1; i < count * 2; i++) pts.push(at((len * i) / (count * 2), (i % 2 ? -1 : 1) * amp * wobble()));
  };
  const c = amp;
  // three points per corner keep the lobe round
  const corner = (x: number, y: number, sx: number, sy: number) => {
    const lobe: Pt[] = [[x + sx * 1.15 * c, y - sy * 0.45 * c], [x + sx * 0.8 * c, y + sy * 0.8 * c], [x - sx * 0.45 * c, y + sy * 1.15 * c]];
    pts.push(...(sx === sy ? lobe : lobe.reverse()));
  };
  corner(0, 0, -1, -1);
  side(w, (s, o) => [s, -o]);
  corner(w, 0, 1, -1);
  side(h, (s, o) => [w + o, s]);
  corner(w, h, 1, 1);
  side(w, (s, o) => [w - s, h + o]);
  corner(0, h, -1, 1);
  side(h, (s, o) => [-o, h - s]);
  return pts;
}

/** Closed Catmull-Rom spline through the points. */
function smooth(p: Pt[], steps = 9): Pt[] {
  const out: Pt[] = [];
  const at = (i: number) => p[(i + p.length) % p.length]!;
  for (let i = 0; i < p.length; i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let k = 0; k < steps; k++) {
      const t = k / steps, t2 = t * t, t3 = t2 * t;
      const f = (j: 0 | 1) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3);
      out.push([f(0), f(1)]);
    }
  }
  return out;
}

export function wavyFrame(w: number, h: number, o: WavyOptions = {}): string {
  const { amp = 13, wave = 170, thin = 3.2, thick = 5.2, seed = 1 } = o;
  const line = smooth(centreLine(w, h, amp, wave, seed));
  const outer: Pt[] = [], inner: Pt[] = [];
  line.forEach(([x, y], i) => {
    const [px, py] = line[(i - 1 + line.length) % line.length]!;
    const [nx, ny] = line[(i + 1) % line.length]!;
    const dir = Math.atan2(ny - py, nx - px);
    const half = (thin + (thick - thin) * Math.abs(Math.sin(dir - 0.6))) / 2;
    const [ox, oy] = [Math.sin(dir) * half, -Math.cos(dir) * half];
    outer.push([x + ox, y + oy]);
    inner.push([x - ox, y - oy]);
  });
  const d = (ps: Pt[]) => 'M' + ps.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L') + 'Z';
  return d(outer) + d(inner.reverse());
}
