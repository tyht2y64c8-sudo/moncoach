type RGB = [number, number, number];
const parse = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as RGB;
const lum = (c: RGB) => {
  const [r, g, b] = c.map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: RGB, b: RGB) => {
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};

/** Garde les textes lisibles quelle que soit la couleur choisie par le coach. */
export function themeVars(accent: string, theme: "sombre" | "clair") {
  const base = parse(accent);
  const surface: RGB = theme === "sombre" ? [38, 38, 43] : [255, 255, 255];
  const target = theme === "sombre" ? 255 : 0;
  let ink = base;
  for (let t = 0; t <= 1 && contrast(ink, surface) < 4.5; t += 0.05) {
    ink = base.map((v) => Math.round(v + (target - v) * t)) as RGB;
  }
  return {
    "--accent": accent,
    "--on-accent": contrast(base, [17, 17, 17]) >= contrast(base, [255, 255, 255]) ? "#111111" : "#ffffff",
    "--accent-ink": `rgb(${ink.join(" ")})`,
  } as React.CSSProperties;
}
