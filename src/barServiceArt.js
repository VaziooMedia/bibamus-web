// BarLife : les dessins du service (barService.js), en texte SVG. Redessinés à chaque image : du texte mis d'un coup dans le <svg> va plus vite que des centaines d'éléments React.
// Le seul mot écrit par le joueur est le nom du bar : il passe par `esc`.
import { COLORS } from "./constants.js";
import { fitText } from "./textFit.js";
import { ITEMS, ORDER, TRAY, ZONE } from "./barService.js";

const GREEN = COLORS.amber, DARK = "#0D1B2A", INK = COLORS.ink, GOLD = "#F2C94C", RED = "#FF5C6C";
const TITLE = "font-family=\"Urbanist,sans-serif\" font-weight=\"900\"";
const range = (n) => Array.from({ length: n }, (_, i) => i);
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const STAR = `<path d="M12 2.5l2.9 6.2 6.7.8-5 4.6 1.4 6.7-6-3.4-6 3.4 1.4-6.7-5-4.6 6.7-.8z" fill="${GOLD}"/>`;

// Chaque chose servie, posée sur y = 0, environ 30 de haut. `fill` : la bière qui monte (0 à 100).
function thing(item, fill = 100) {
  if (item === "beer") {
    const h = 25 * Math.min(1, fill / 100);
    return `<path d="M-9-30h18l-2 30h-14z" fill="#DCE8F2" opacity=".28"/>${fill > 0 ? `<path d="M${-7 - h * 0.06}${-h - 1}h${14 + h * 0.12}L7-1h-14z" fill="#F0A92B"/>` : ""}${fill > 55 ? `<rect x="-9" y="${-h - 5}" width="18" height="6" rx="3" fill="#FFF8E6"/>` : ""}<path d="M-9-30h18l-2 30h-14z" fill="none" stroke="#DCE8F2" stroke-width="1.5" opacity=".7"/>`;
  }
  if (item === "soda") return `<path d="M-8-28h16l-2 28h-12z" fill="#BFF0E2"/><path d="M-7.600-22h15.200l-1.600 22h-12z" fill="#63D2B2"/><circle cx="6" cy="-28" r="6" fill="${GOLD}" stroke="#fff" stroke-width="1.500"/><path d="M-3-4l5-32" stroke="#EF007C" stroke-width="2.500"/>`;
  if (item === "wine") return `<path d="M0-13v11M-7-1h14" stroke="#DCE8F2" stroke-width="2.500" stroke-linecap="round"/><path d="M-9-31h18q1 18-9 18t-9-18z" fill="#DCE8F2" opacity=".35"/><path d="M-9-25h18q-1 12-9 12t-9-12z" fill="#B3204A"/>`;
  if (item === "coffee") return `<path d="M-10-18h20v8q0 9-10 9t-10-9z" fill="${INK}"/><path d="M10-15q7 0 6 5-1 5-8 5" fill="none" stroke="${INK}" stroke-width="3"/><ellipse cx="0" cy="-18" rx="10" ry="3" fill="#5A3520"/><path d="M-4-24q-3-4 0-8M4-24q-3-4 0-8" fill="none" stroke="${INK}" stroke-width="1.800" stroke-linecap="round" opacity=".7"/>`;
  return `<path d="M-8-14l-2-16M-4-14v-19M0-14l1-17M4-14l3-18M8-14l2-14" stroke="${GOLD}" stroke-width="4" stroke-linecap="round"/><path d="M-12-18q12 7 24 0l-4 18h-16z" fill="#E2564F"/>`;
}
// Peau, cheveux, habit.
const LOOKS = [["#E9B48C", "#C98F2E", "#00A5D6"], ["#C98A5E", "#20140E", "#EF007C"], ["#A86B45", "#17110E", "#F2F2E8"], ["#E9B48C", "#B5432B", "#6B4FA0"], ["#C98A5E", "#3B2418", "#F27A45"], ["#E9B48C", "#5B3A22", "#2BA35A"], ["#A86B45", "#17110E", "#F2C94C"]];
// Un client, pieds sur y = 0. `mood` : 2 content, 1 attend, 0 s'impatiente.
export function person(kind, look, mood) {
  const [skin, hair0, cloth0] = LOOKS[look];
  const hair = kind === "elder" ? "#D8DCE3" : hair0;
  const cloth = kind === "worker" ? "#2F4668" : kind === "fan" ? "#C4202F" : cloth0;
  const mouth = mood === 2 ? "M-4-41q4 5 8 0" : mood === 1 ? "M-3-39.500h6" : "M-4-38q4-4 8 0";
  let s = `<rect x="-13" y="-34" width="26" height="36" rx="9" fill="${cloth}"/><circle cy="-46" r="11" fill="${skin}"/><path d="M-11-47a11 11 0 0 1 22 0q-5-5-11-5t-11 5z" fill="${hair}"/>`;
  s += `<circle cx="-4" cy="-45.500" r="1.300" fill="${DARK}"/><circle cx="4" cy="-45.500" r="1.300" fill="${DARK}"/><path d="${mouth}" fill="none" stroke="${DARK}" stroke-width="1.500" stroke-linecap="round"/>`;
  if (mood === 0) s += `<path d="M-6.500-50l4 1.500M6.500-50l-4 1.500" stroke="${DARK}" stroke-width="1.300" stroke-linecap="round"/>`;
  if (kind === "elder") s += `<circle cx="-4" cy="-45.500" r="3.200" fill="none" stroke="${DARK}"/><circle cx="4" cy="-45.500" r="3.200" fill="none" stroke="${DARK}"/>`;
  if (kind === "worker") s += `<path d="M-6-34h12l-6 7z" fill="${INK}"/><path d="M-2-31h4l2 14-4 4-4-4z" fill="${GOLD}"/>`;
  if (kind === "fan") s += `<rect x="-11" y="-36" width="22" height="6" rx="3" fill="${INK}"/><rect x="-3" y="-36" width="6" height="6" fill="#C4202F"/><rect x="3" y="-33" width="7" height="17" rx="2" fill="${INK}"/><path d="M3-27h7M3-21h7" stroke="#C4202F" stroke-width="3"/>`;
  if (kind === "regular") s += `<path d="M-12-49a12 11 0 0 1 24 0z" fill="#3E5C46"/><path d="M-3-49h17" stroke="#2C4433" stroke-width="3.500" stroke-linecap="round"/>`;
  if (kind === "tourist") s += `<path d="M-8-33l8 14 8-14" fill="none" stroke="${DARK}" stroke-width="1.500"/><rect x="-6" y="-21" width="12" height="8" rx="2" fill="${DARK}"/><circle cy="-17" r="2.500" fill="#8FC7E8"/>`;
  return s;
}
// Le dessin fait 390 × 600 : les clients, le comptoir et son plateau, les postes.
export const COUNTER = 330;
export const BENCH = 404;
export const SLOT = (i) => 90 + i * 70;
export const POSTS = { beer: [0, 110], soda: [110, 70], wine: [180, 70], coffee: [250, 70], fries: [320, 70] };
const left = (g) => (g.gear.mate ? 42 : 0); // la place de la barmaid
export const seatX = (g, i) => left(g) + ((390 - left(g)) / g.seats.length) * (i + 0.5);
export const seatAt = (g, x) => Math.floor((x - left(g)) / ((390 - left(g)) / g.seats.length));

// Le décor déborde du dessin (à gauche, à droite et en haut), pour remplir les écrans plus longs ou plus larges. Selon ce que mon bar possède : ce qui ne bouge pas (derrière les clients, puis le comptoir devant eux).
export function decor(bar, name) {
  const L = (id) => bar.levels[id] || 0;
  const total = ["counter", "stools", "shelf", "tap", "coffee", "tables", "darts", "jukebox"].reduce((n, id) => n + L(id), 0);
  const wall = total >= 28 ? "#5B2F4A" : total >= 14 ? "#5A3530" : "#46302D";
  const k = Math.max(0, L("counter") - 1);
  const top = ["#A87B4F", "#B98755", "#D9A066", "#E0AE72", GOLD][k];
  const sign = fitText(name, { size: 20, max: 118, family: "'Urbanist', sans-serif", weight: 900, small: 14 });
  let s = `<rect x="-300" y="-500" width="990" height="${500 + COUNTER}" fill="${wall}"/><rect x="-300" y="238" width="990" height="100" fill="rgba(0,0,0,.2)"/><path d="M-300 238h990" stroke="rgba(0,0,0,.25)" stroke-width="3"/>`;
  s += (total >= 8 ? [40, 195, 350] : [195]).map((x) => `<path d="M${x}-500v514" stroke="${DARK}" stroke-width="2"/><path d="M${x - 15} 27a15 13 0 0 1 30 0z" fill="${GOLD}"/><circle cx="${x}" cy="28" r="34" fill="${GOLD}" opacity=".1"/>`).join("");
  if (L("shelf")) s += `<g transform="translate(20 56)"><rect width="104" height="5" y="44" fill="#D9A066"/>${range(L("shelf") + 1).map((i) => `<path d="M${4 + i * 17} 44v-20q0-5 3-7v-10h5v10q3 2 3 7v20z" fill="${["#8A4B22", "#D98236", "#2B7A50", "#7A1F36", "#00A5D6", GOLD][i]}"/>`).join("")}</g>`;
  if (L("darts")) s += `<g transform="translate(334 84)"><circle r="25" fill="${DARK}"/><circle r="19" fill="${COLORS.pinkFluo}"/><circle r="13" fill="${INK}"/><circle r="7" fill="#2BA35A"/><circle r="3" fill="${COLORS.pinkFluo}"/></g>`;
  s += `<rect x="129" y="54" width="132" height="42" rx="9" fill="${DARK}" stroke="${GREEN}" stroke-width="2"/>${sign.lines.map((l, i) => `<text x="195" y="${sign.lines.length > 1 ? 72 + i * 16 : 75 + sign.size * 0.34}" text-anchor="middle" ${TITLE} font-size="${sign.size}" fill="${GREEN}">${esc(l)}</text>`).join("")}`;
  const front = `<rect x="-300" y="${COUNTER}" width="990" height="12" fill="${top}"/><rect x="-300" y="${COUNTER + 12}" width="990" height="${BENCH - COUNTER - 12}" fill="${["#6B452F", "#7A4E33", "#8A5A3B", "#96613D", "#A56A41"][k]}"/><path d="M-300 ${BENCH - 3}h990" stroke="rgba(0,0,0,.3)" stroke-width="6"/><rect x="-300" y="${BENCH}" width="990" height="400" fill="#14263A"/>`;
  return [s, front];
}
function bubble(c, x) {
  const n = c.wants.length, gap = n > 2 ? 20 : 25, w = Math.max(44, n * gap + 10), y = 150;
  const share = c.left / c.wait, col = share > 0.5 ? GREEN : share > 0.25 ? GOLD : RED;
  return `<g transform="translate(${x} ${y})"><path d="M-6 51l6 8 6-8z" fill="${INK}"/><rect x="${-w / 2}" y="0" width="${w}" height="52" rx="11" fill="${INK}"/>${c.wants.map((q, k) => `<g transform="translate(${(k - (n - 1) / 2) * gap} 38) scale(${n > 2 ? 0.74 : 0.86})" opacity="${q.done ? 0.18 : 1}">${dark(q.item)}</g>`).join("")}<rect x="${-w / 2 + 6}" y="43" width="${w - 12}" height="5" rx="2.500" fill="#CDD3DB"/><rect x="${-w / 2 + 6}" y="43" width="${(w - 12) * share}" height="5" rx="2.500" fill="${share > 0.5 ? "#1FB84A" : col}"/></g>`;
}
// Sur la bulle claire, les verres clairs ont besoin d'un bord foncé.
const dark = (item) => thing(item).replaceAll("#DCE8F2", "#7D8CA3").replaceAll(`fill="${INK}"`, `fill="#FFFFFF" stroke="#7D8CA3" stroke-width="1.500"`).replaceAll(`stroke="${INK}"`, `stroke="#7D8CA3"`);
const label = (x, text) => `<text x="${x}" y="588" text-anchor="middle" font-family="Work Sans,sans-serif" font-weight="600" font-size="13" fill="${INK}">${text}</text>`;
// Tout ce qui bouge. `ui` : { front : le comptoir ; floats : les mots qui montent ; shake : clients qu'on a touchés pour rien ; pickId : la chose du plateau à jeter ; mateAt : quand la barmaid a servi }.
export function live(g, ui) {
  let s = "";
  g.seats.forEach((c, i) => {
    const x = seatX(g, i);
    if (!c) return;
    const inn = c.phase === "in" ? Math.min(1, c.at / 0.45) : 1, out = c.phase === "out" ? Math.max(0, (c.at - 0.35) / 0.55) : 0;
    const dy = (1 - inn) * 120 + out * 130;
    const mood = c.phase === "out" ? (c.happy ? 2 : 0) : c.left / c.wait > 0.5 ? 2 : c.left / c.wait > 0.25 ? 1 : 0;
    const jig = ui.shake[i] > g.t ? Math.sin(g.t * 60) * 4 : mood === 0 && c.phase === "wait" ? Math.sin(g.t * 22) * 1.5 : 0;
    s += `<g transform="translate(${x + jig} ${COUNTER + 4 + dy}) scale(1.95)">${person(c.kind, c.look, mood)}</g>`;
    if (c.phase === "wait") s += bubble(c, Math.max(40, Math.min(350, x)) + (ui.shake[i] > g.t ? jig : 0));
  });
  if (g.gear.mate) {
    const up = g.t - ui.mateAt < 0.9;
    s += `<g transform="translate(18 ${COUNTER + (up ? 6 : 26)}) scale(1.25)"><path d="M-14-61a14 14 0 0 1 28 0v19h-28z" fill="#20140E"/><circle cy="-60" r="12" fill="#C98A5E"/><path d="M-13-61a13 13 0 0 1 26 0z" fill="#20140E"/><rect x="-17" y="-46" width="34" height="52" rx="11" fill="${INK}"/><rect x="-10" y="-34" width="20" height="42" fill="${DARK}"/></g>`;
  }
  s += ui.front;
  // le plateau
  range(TRAY).forEach((i) => {
    const t = g.tray[i], x = SLOT(i);
    s += `<rect x="${x - 29}" y="347" width="58" height="46" rx="9" fill="rgba(0,0,0,.25)"/>`;
    if (!t) return;
    const pop = Math.min(1, 0.6 + (g.t - t.at) * 3);
    if (t.id === ui.pickId) s += `<rect x="${x - 29}" y="347" width="58" height="46" rx="9" fill=RED/><path d="M${x - 8} 362l16 16M${x + 8} 362l-16 16" stroke="#fff" stroke-width="4" stroke-linecap="round"/>`;
    else s += `<g transform="translate(${x} 388) scale(${1.15 * pop})">${thing(t.item)}</g>${t.perfect ? `<g transform="translate(${x + 15} 350) scale(.6)">${STAR}</g>` : ""}`;
  });
  // la pompe : un grand verre, et le trait vert
  // le verre est en haut et le bouton en bas : le doigt ne cache pas la bière qui monte
  const p = g.pour, z = ZONE[g.gear.tap], H = 72, base = 532, rim = 454, yy = (f) => base - (H * f) / 100;
  s += `<rect x="6" y="412" width="102" height="182" rx="12" fill="${p.hold ? "#22405F" : "#1B3149"}"/><path d="M22 532v-98q0-8 8-8h36v10" fill="none" stroke="#C9D3E0" stroke-width="8" stroke-linejoin="round"/><path d="M${p.hold ? 74 : 60} 422l${p.hold ? 14 : 0}-${p.hold ? 5 : 12}" stroke="${GREEN}" stroke-width="8" stroke-linecap="round"/>`;
  if (p.hold) s += `<path d="M66 436v${Math.max(4, yy(p.fill) - 436)}" stroke="#F0A92B" stroke-width="5"/>`;
  const glass = `M43 ${rim}h46l-5 ${base - rim}h-36z`;
  s += `<path d="${glass}" fill="#DCE8F2" opacity=".14"/>`;
  if (p.fill > 0) { const y = yy(Math.min(107, p.fill)), k = (base - y) / (base - rim); s += `<path d="M${48 - 5 * k} ${y}H${84 + 5 * k}L84 ${base}H48z" fill="#F0A92B"/><rect x="${46 - 5 * k}" y="${y - 6}" width="${40 + 10 * k}" height="8" rx="4" fill="#FFF8E6"/>`; }
  if (p.spill) s += `<path d="M36 ${base + 3}q30-10 60 0" stroke="#F0A92B" stroke-width="8" fill="none" stroke-linecap="round"/><path d="M42 458q-5 34 4 72M90 458q5 34-4 72" stroke="#F0A92B" stroke-width="5" fill="none"/>`;
  s += `<path d="${glass}" fill="none" stroke="#DCE8F2" stroke-width="2.500"/><rect x="38" y="${yy(100)}" width="56" height="${yy(z) - yy(100)}" fill="${GREEN}" opacity=".35"/><path d="M36 ${yy(100)}h60M36 ${yy(z)}h60" stroke="${GREEN}" stroke-width="2.500"/>`;
  s += `<rect x="14" y="545" width="86" height="42" rx="21" fill="${p.hold ? "#2BD955" : GREEN}"/><text x="57" y="571" text-anchor="middle" font-family="Work Sans,sans-serif" font-weight="700" font-size="15" fill="#08131F">Bière</text>`;
  // les autres postes
  for (const item of ORDER.slice(1)) {
    const [x0, w] = POSTS[item], x = x0 + w / 2, open = g.items.includes(item), k = g.work[item];
    if (!open) { s += `<rect x="${x0 + 3}" y="413" width="${w - 6}" height="180" rx="12" fill="none" stroke="#33485F" stroke-width="2" stroke-dasharray="5 6"/><g opacity=".22" transform="translate(${x} 524) scale(1.400)">${thing(item)}</g>`; continue; }
    const hot = item === "fries" && k && k.ready;
    s += `<rect x="${x0 + 3}" y="412" width="${w - 6}" height="182" rx="12" fill="${hot ? "#4A3A12" : k ? "#22405F" : "#1B3149"}"/>`;
    if (item === "coffee") s += `<rect x="${x - 25}" y="434" width="50" height="58" rx="6" fill="${["#8792A6", "#C9D3E0", "#E2564F"][Math.ceil(g.gear.coffee / 2) - 1]}"/><rect x="${x - 18}" y="444" width="36" height="18" rx="3" fill="${DARK}"/><path d="M${x - 7} 492v8M${x + 7} 492v8" stroke="#C9D3E0" stroke-width="4"/>${k && !k.ready ? `<path d="M${x} 498v22" stroke="#7A4A2C" stroke-width="3"/>` : ""}`;
    else if (item === "fries") s += `<rect x="${x - 26}" y="452" width="52" height="52" rx="6" fill="#A3AEC0"/><rect x="${x - 20}" y="458" width="40" height="18" rx="3" fill="#C98F2E"/>${k && !k.ready ? range(4).map((i) => `<circle cx="${x - 13 + i * 9}" cy="${467 - ((g.t * 30 + i * 9) % 12)}" r="3" fill="#FFE9A8"/>`).join("") : ""}`;
    else if (item === "soda") s += range(3).map((i) => `<g transform="translate(${x - 17 + i * 17} 500)"><path d="M-6 0v-38q0-5 3-8v-10h6v10q3 3 3 8v38z" fill="#63D2B2"/><rect x="-6" y="-28" width="12" height="13" fill="${GOLD}"/></g>`).join("");
    else s += range(3).map((i) => `<g transform="translate(${x - 17 + i * 17} 500)"><path d="M-6 0v-34q0-6 4-10v-16h4v16q4 4 4 10v34z" fill="#5B1830"/><rect x="-6" y="-26" width="12" height="14" fill="${INK}"/></g>`).join("");
    s += `<g transform="translate(${x} ${item === "fries" && hot ? 556 + Math.sin(g.t * 14) * 2 : 556}) scale(1.200)" opacity="${k ? 1 : 0.55}">${thing(item)}</g>`;
    if (k) { const f = k.ready ? (item === "fries" ? k.left / 6 : 1) : 1 - k.left / k.total; s += `<rect x="${x - 25}" y="564" width="50" height="6" rx="3" fill="#33485F"/><rect x="${x - 25}" y="564" width="${50 * Math.max(0, Math.min(1, f))}" height="6" rx="3" fill="${hot ? RED : GREEN}"/>`; }
    s += label(x, ITEMS[item].name);
  }
  for (const f of ui.floats) { const k = g.t - f.t; s += `<text x="${f.x}" y="${f.y - k * 34}" opacity="${Math.min(1, 2.2 - k * 2)}" text-anchor="middle" ${TITLE} font-size="${f.size || 24}" fill="${f.color}" stroke="${DARK}" stroke-width="5" paint-order="stroke">${f.text}</text>`; }
  return s;
}
