// Faire tenir un nom dans un dessin SVG sans déformer les lettres : mesure la vraie largeur, puis réduit la taille, ou passe sur deux lignes si elle deviendrait trop petite.
let ctx;
export function textWidth(text, size, family, weight) {
  try {
    if (!ctx) ctx = document.createElement("canvas").getContext("2d");
    ctx.font = `${weight} ${size}px ${family}`;
    return ctx.measureText(text).width;
  } catch {
    return text.length * size * 0.62; // pas de canvas : une estimation large
  }
}
export function fitText(text, { size, max, family, weight, small = 0 }) {
  const fit = (lines, top) => Math.min(top, ...lines.map((l) => (top * max) / Math.max(1, textWidth(l, top, family, weight))));
  const one = { lines: [text], size: fit([text], size) };
  const words = text.split(" ");
  if (!small || one.size >= small || words.length < 2) return one;
  const splits = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(" "), words.slice(i + 1).join(" ")]);
  return splits.map((lines) => ({ lines, size: fit(lines, small) })).reduce((a, b) => (b.size > a.size || (b.size === a.size && Math.abs(b.lines[0].length - b.lines[1].length) < Math.abs(a.lines[0].length - a.lines[1].length)) ? b : a), one);
}
