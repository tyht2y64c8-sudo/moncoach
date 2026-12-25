/** Format des couleurs tirées d'une photo : principale, puis seconde. */
export const COLORS = /^#[0-9a-f]{6},#[0-9a-f]{6}$/;

const hsl = (r: number, g: number, b: number) => {
  const max = Math.max(r, g, b) / 255, min = Math.min(r, g, b) / 255, d = max - min, l = (max + min) / 2;
  const h = !d ? 0 : max === r / 255 ? ((g - b) / 255 / d + 6) % 6 : max === g / 255 ? (b - r) / 255 / d + 2 : (r - g) / 255 / d + 4;
  return [h * 60, d ? d / (1 - Math.abs(2 * l - 1)) : 0, l, d];
};
const hex = (h: number, s: number, l: number) => "#" + [0, 8, 4].map((n) => {
  const k = (n + (((h % 360) + 360) % 360) / 30) % 12;
  return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, "0");
}).join("");

/** Deux couleurs vives tirées des pixels (RGBA) d'une photo. Vide si elle est en noir et blanc. */
export function palette(pixels: ArrayLike<number>): string {
  const N = 36, bins = Array.from({ length: N }, () => ({ w: 0, x: 0, y: 0, s: 0, l: 0 }));
  let all = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    const [h, s, l, d] = hsl(pixels[i], pixels[i + 1], pixels[i + 2]);
    if (d < 0.12) continue; // gris, noir ou blanc
    const w = d * d, b = bins[Math.floor(h / (360 / N)) % N], a = (h * Math.PI) / 180;
    b.w += w; b.x += Math.cos(a) * w; b.y += Math.sin(a) * w; b.s += s * w; b.l += l * w; all += w;
  }
  if (all / (pixels.length / 4) < 0.004) return "";
  // Une teinte et ses deux voisines comptent ensemble.
  const groups = bins.map((_, i) => [-1, 0, 1].map((k) => bins[(i + k + N) % N]).reduce((t, b) => ({ w: t.w + b.w, x: t.x + b.x, y: t.y + b.y, s: t.s + b.s, l: t.l + b.l }), { w: 0, x: 0, y: 0, s: 0, l: 0 }));
  const hue = (g: (typeof groups)[number]) => (Math.atan2(g.y, g.x) * 180) / Math.PI, away = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180);
  const sorted = groups.filter((g) => g.w).sort((a, b) => b.w - a.w), first = sorted[0];
  const second = sorted.find((g) => g.w > first.w * 0.04 && away(hue(g), hue(first)) > 28);
  const vivid = (h: number, s: number, l: number) => hex(h, Math.min(1, Math.max(0.65, s)), Math.min(0.62, Math.max(0.54, l)));
  return `${vivid(hue(first), first.s / first.w, first.l / first.w)},${second ? vivid(hue(second), second.s / second.w, second.l / second.w) : vivid(hue(first) + 30, first.s / first.w, 0.6)}`;
}
