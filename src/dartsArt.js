// Dart Fever : la cible et ce qui bouge dessus, en texte SVG redessiné à chaque image (même méthode que barServiceArt.js). Règles : darts.js.
// Aux couleurs de Bibamus (Mehdi, 2027-01-02, 14:33) : bleu nuit, anneaux vert fluo et rose, fléchettes jaunes pour soi et cyan pour l'adversaire.
import { COLORS } from "./constants.js";
import { NUMBERS, RINGS, scatter, spotOf, targetName, useful, wayOut } from "./darts.js";

const GREEN = COLORS.amber, LEAF = COLORS.amberDark, DARK = COLORS.paper, INK = COLORS.ink, SOFT = COLORS.inkSoft, LINE = COLORS.paperAlt, CARD = COLORS.surface, PINK = COLORS.pinkFluo, ROSE = "#FF7FB6";
const DEEP = "#0F1E31", STEEL = "#2C4868";
export const DART_COLORS = [COLORS.bobYellow, COLORS.jetonFluo];
const CX = 195, CY = 200, K = 0.98; // le centre de la cible dans le dessin de 390 × 506, et la taille d'un millimètre
export const px = (x, y) => [CX + x * K, CY + y * K];
export const mm = (x, y) => [(x - CX) / K, (y - CY) / K];
export const MM = K;

const at = (r, deg) => { const a = (deg * Math.PI) / 180; return `${(CX + Math.sin(a) * r * K).toFixed(1)} ${(CY - Math.cos(a) * r * K).toFixed(1)}`; };
const slice = (r1, r2, d, fill) => `<path d="M${at(r1, d - 9)}L${at(r2, d - 9)}A${r2 * K} ${r2 * K} 0 0 1 ${at(r2, d + 9)}L${at(r1, d + 9)}A${r1 * K} ${r1 * K} 0 0 0 ${at(r1, d - 9)}z" fill="${fill}"/>`;
export function board() {
  let s = `<defs><radialGradient id="glow"><stop offset=".8" stop-color="${GREEN}" stop-opacity=".22"/><stop offset="1" stop-color="${GREEN}" stop-opacity="0"/></radialGradient></defs><circle cx="${CX}" cy="${CY}" r="225" fill="url(#glow)"/><circle cx="${CX}" cy="${CY}" r="192" fill="#0A1626" stroke="${GREEN}" stroke-width="2.500"/>`;
  NUMBERS.forEach((n, i) => {
    const d = i * 18, even = i % 2 === 0, ring = even ? PINK : LEAF;
    s += slice(RINGS.outer, RINGS.double[1], d, even ? DEEP : STEEL) + slice(...RINGS.triple, d, ring) + slice(...RINGS.double, d, ring);
    const [x, y] = at(181, d).split(" ");
    s += `<text x="${x}" y="${+y + 6}" text-anchor="middle" font-family="Urbanist,sans-serif" font-weight="900" font-size="17" fill="${INK}">${n}</text>`;
  });
  s += `<g stroke="${DARK}" stroke-width="1.500" fill="none">${NUMBERS.map((_, i) => `<path d="M${at(RINGS.outer, i * 18 - 9)}L${at(RINGS.double[1], i * 18 - 9)}"/>`).join("")}${[...RINGS.triple, ...RINGS.double].map((r) => `<circle cx="${CX}" cy="${CY}" r="${r * K}"/>`).join("")}</g>`;
  return s + `<circle cx="${CX}" cy="${CY}" r="${RINGS.outer * K}" fill="${LEAF}" stroke="${DARK}" stroke-width="1.500"/><circle cx="${CX}" cy="${CY}" r="${RINGS.bull * K}" fill="${PINK}" stroke="${DARK}" stroke-width="1.500"/>`;
}
// Une fléchette plantée : la pointe est sur (0, 0), le corps part vers nous, en bas.
const stuck = (x, y, color, s = 1, turn = 0) => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${s})"><path d="M0 0l3 11" stroke="#DDE3EA" stroke-width="2"/><path d="M3 11l5 17" stroke="#8792A6" stroke-width="5" stroke-linecap="round"/><path d="M8 28l3 9" stroke="${DARK}" stroke-width="2.5"/><path d="M10 34l-7 5 3 13 7 5 7-9-3-13z" fill="${color}"/><path d="M10 34l3 23" stroke="rgba(0,0,0,.35)" stroke-width="1.5"/></g>`;
const held = (color) => `<path d="M0-25v10" stroke="#DDE3EA" stroke-width="2"/><path d="M0-15v17" stroke="${SOFT}" stroke-width="6" stroke-linecap="round"/><path d="M0 3l-9 7v13l9-5 9 5V10z" fill="${color}"/>`;
const shade = NUMBERS.map((_, i) => slice(RINGS.outer, RINGS.double[1] + 1, i * 18, DARK));
const line = (text) => `<text x="195" y="421" text-anchor="middle" font-family="Work Sans,sans-serif" font-weight="600" font-size="15" fill="${INK}" stroke="${DARK}" stroke-width="5" paint-order="stroke">${text}</text>`;
// `ui` : { phase, clock, aim : [x, y] du viseur et `speed`, fly : la fléchette en vol, floats, mine : c'est à moi de viser, tip : le conseil }.
export function live(g, ui) {
  const { phase, clock, fly } = ui;
  const col = DART_COLORS[g.turn];
  let s = "";
  const on = useful(g);
  if (on) {
    s += `<g opacity=".72">${NUMBERS.map((n, i) => (on.includes(n) ? "" : shade[i])).join("")}${on.includes(25) ? "" : `<circle cx="${CX}" cy="${CY}" r="${RINGS.outer * K}" fill="${DARK}"/>`}</g>`; // les numéros qui ne servent à rien s'éteignent
  }
  const way = ui.mine ? wayOut(g) : null;
  if (way) { const [x, y] = px(...spotOf(way[0])); s += `<circle cx="${x}" cy="${y}" r="${13 + Math.sin(clock * 5) * 2}" fill="none" stroke="#fff" stroke-width="3"/>`; }
  for (const h of g.hits) { const [x, y] = px(h.x, h.y); s += stuck(x, y, col, 1, h.x / 12); }
  // en bas : les trois fléchettes du tour, chacune laisse sa place à ce qu'elle a touché
  [0, 1, 2].forEach((i) => {
    const h = g.hits[i], x = 74 + i * 121, cur = i === g.hits.length && phase !== "over";
    s += `<rect x="${x - 54}" y="438" width="108" height="62" rx="12" fill="${CARD}" stroke="${cur ? GREEN : LINE}" stroke-width="2"/>`;
    if (h) {
      const two = h.m > 1 && h.n !== 25;
      const a = h.score === 50 ? "Plein centre" : two ? h.name.split(" ")[0] : "";
      const b = h.score === 50 ? "50" : two ? h.n : h.score || "0";
      s += `<text x="${x}" y="${a ? 481 : 478}" text-anchor="middle" font-family="Urbanist,sans-serif" font-weight="900" font-size="25" fill="${h.good ? INK : SOFT}">${b}</text>`;
      if (a || !h.score) s += `<text x="${x}" y="${a ? 457 : 494}" text-anchor="middle" font-family="Work Sans,sans-serif" font-weight="600" font-size="12.500" fill="${a && h.good ? GREEN : SOFT}">${a || "à côté"}</text>`;
    } else if (!(fly && cur)) s += `<g transform="translate(${x} 470) rotate(38)">${held(col)}</g>`;
  });
  if (!ui.floats.some((f) => f.y > 410)) s += way ? line(`Pour finir : ${way.map(targetName).join(", ")}`) : ui.tip ? line(ui.tip) : "";
  if (phase === "aim") {
    const [x, y] = ui.aim;
    const e = scatter(ui.speed), r = 9 + e * 1.9, calm = e < 5, c = calm ? col : "#fff"; // petit, et de la couleur de ses fléchettes : la main est calme
    s += `<circle cx="${x}" cy="${y}" r="${r}" fill="rgba(255,255,255,.1)" stroke="${DARK}" stroke-width="5"/><circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${c}" stroke-width="2.500"/><path d="M${x - r - 9} ${y}h12M${x + r - 3} ${y}h12M${x} ${y - r - 9}v12M${x} ${y + r - 3}v12" stroke="${c}" stroke-width="2.500"/><circle cx="${x}" cy="${y}" r="2.600" fill="${c}"/>`;
  }
  if (fly) { const k = Math.min(1, (clock - fly.t) / 0.24), x = CX + (fly.x - CX) * k, y = 500 + (fly.y - 500) * k - Math.sin(k * Math.PI) * 30; s += stuck(x, y, col, 2.6 - 1.6 * k, fly.x > CX ? 4 : -4); }
  for (const f of ui.floats) { const k = clock - f.t; s += `<text x="${f.x}" y="${f.y - k * 22}" opacity="${Math.min(1, 2.5 - k * 2)}" text-anchor="middle" font-family="Urbanist,sans-serif" font-weight="900" font-size="${f.size}" fill="${{ good: COLORS.bobYellow, win: GREEN, bad: ROSE }[f.tone] || INK}" stroke="${DARK}" stroke-width="6" paint-order="stroke">${f.text}</text>`; }
  return s;
}
