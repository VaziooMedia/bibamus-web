// Dart Fever (BibaPlay et BarLife) : les fléchettes, sans dessin. Quatre jeux : 301, 501, Cricket, Around the World (Mehdi, 2027-01-02, 14:12 à 15:09). Règles et réglages : docs/BIBAPLAY.md.
// Les distances sont en millimètres depuis le centre de la cible. Dessins : dartsArt.js ; écran : components/DartFever.jsx.
export const NUMBERS = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
export const RINGS = { bull: 7.5, outer: 17, triple: [94, 108], double: [157, 171] }; // un peu plus larges qu'une vraie cible : un doigt est moins précis qu'une main
const BULL = 25;

export function hitAt(x, y) {
  const r = Math.hypot(x, y);
  if (r <= RINGS.bull) return { n: BULL, m: 2, score: 50, name: "Plein centre" };
  if (r <= RINGS.outer) return { n: BULL, m: 1, score: 25, name: "25" };
  if (r > RINGS.double[1]) return { n: 0, m: 0, score: 0, name: "À côté" };
  const n = NUMBERS[Math.floor((((Math.atan2(x, -y) * 180) / Math.PI + 369) % 360) / 18)];
  const m = r >= RINGS.triple[0] && r <= RINGS.triple[1] ? 3 : r >= RINGS.double[0] ? 2 : 1;
  return { n, m, score: n * m, name: m === 3 ? `Triple ${n}` : m === 2 ? `Double ${n}` : `${n}` };
}
// Le milieu d'une case, pour viser ou montrer.
export function spotOf({ n, m }) {
  if (n === BULL) return [m === 2 ? 0 : 12, 0];
  const a = (NUMBERS.indexOf(n) * 18 * Math.PI) / 180;
  const r = m === 3 ? 101 : m === 2 ? 164 : 132;
  return [Math.sin(a) * r, -Math.cos(a) * r];
}
export const targetName = (t) => (t.n === BULL ? (t.m === 2 ? "plein centre" : "25") : t.m === 3 ? `triple ${t.n}` : t.m === 2 ? `double ${t.n}` : `${t.n}`);

const ALL = [...NUMBERS.flatMap((n) => [1, 2, 3].map((m) => ({ n, m, score: n * m }))), { n: BULL, m: 1, score: 25 }, { n: BULL, m: 2, score: 50 }];
const hard = (t) => (t.n === BULL ? 3 : t.m === 1 ? 0 : t.m === 2 ? 2 : 3);
// Comment arriver à zéro avec ces fléchettes ? Le chemin le plus facile ; null si c'est impossible.
export function finish(left, darts) {
  const one = ALL.filter((t) => t.score === left).sort((a, b) => hard(a) - hard(b))[0];
  if (one) return [one];
  if (darts < 2) return null;
  let best = null;
  for (const t of ALL) {
    if (t.score >= left) continue;
    const rest = finish(left - t.score, darts - 1);
    if (!rest) continue;
    const way = [t, ...rest];
    const cost = way.reduce((s, w) => s + hard(w) + 1.5, 0);
    if (!best || cost < best.cost) best = { way, cost };
  }
  return best && best.way;
}

// ---- Les jeux ----
export const CRICKET = [20, 19, 18, 17, 16, 15, BULL];
export const GAMES = {
  g301: { name: "301", start: 301, text: "Descends de 301 à zéro, exactement" },
  g501: { name: "501", start: 501, text: "Descends de 501 à zéro, exactement" },
  cricket: { name: "Cricket", text: "Ferme les numéros de 15 à 20 et le centre" },
  world: { name: "Around the World", text: "Touche 1, puis 2, 3... jusqu'à 20, et le centre" },
};
const WORLD_END = 22; // 1 à 20, puis 21 = le centre ; 22 = terminé
export const worldTarget = (p) => (p.next > 20 ? BULL : p.next);

// `first` : qui lance en premier.
export function newMatch(game, names, first = 0) {
  return {
    game, turn: first, hits: [], winner: null, bust: false, before: null,
    players: names.map((name) => ({ name, darts: 0, best: 0, left: GAMES[game].start || 0, marks: Object.fromEntries(CRICKET.map((n) => [n, 0])), points: 0, next: 1 })),
  };
}
const closed = (p, n) => p.marks[n] >= 3;
export const allClosed = (p) => CRICKET.every((n) => closed(p, n));
// Au Cricket, un numéro rapporte à celui qui l'a fermé, tant qu'un adversaire ne l'a pas fermé aussi.
const pays = (g, n) => g.players.length > 1 && closed(g.players[g.turn], n) && g.players.some((o, i) => i !== g.turn && !closed(o, n));
// Ce que `n` et `m` font avancer. Rend vrai si la fléchette a servi à quelque chose.
function play(g, h) {
  const p = g.players[g.turn];
  if (GAMES[g.game].start) {
    if (h.score > p.left) { g.bust = true; p.left = g.before; return false; }
    p.left -= h.score;
    if (p.left === 0) g.winner = g.turn;
    return h.score > 0;
  }
  if (g.game === "world") {
    if (h.n !== worldTarget(p)) return false;
    p.next = p.next > 20 ? WORLD_END : Math.min(21, p.next + h.m); // un double avance de 2, un triple de 3, jamais au-delà du centre
    if (p.next === WORLD_END) g.winner = g.turn;
    return true;
  }
  if (!CRICKET.includes(h.n)) return false;
  let used = 0;
  for (let i = 0; i < h.m; i++) {
    if (!closed(p, h.n)) { p.marks[h.n]++; used++; }
    else if (pays(g, h.n)) { p.points += h.n; used++; }
  }
  if (allClosed(p) && g.players.every((o) => o.points <= p.points)) g.winner = g.turn;
  return used > 0;
}
export function dart(g, x, y) {
  const p = g.players[g.turn];
  if (!g.hits.length) { g.before = p.left; g.start = { ...p, marks: { ...p.marks } }; }
  const h = { ...hitAt(x, y), x, y };
  p.darts++;
  h.good = play(g, h);
  g.hits.push(h);
  if (g.winner !== null) p.best = Math.max(p.best, turnGain(g));
  return h;
}
export const turnOver = (g) => g.winner !== null || g.bust || g.hits.length === 3;
// Le bilan du tour : des points (301, 501), des touches (Cricket) ou des numéros (Around the World).
export function turnGain(g) {
  const p = g.players[g.turn];
  const s = g.start;
  if (!s || g.bust) return 0;
  if (GAMES[g.game].start) return s.left - p.left;
  if (g.game === "world") return p.next - s.next;
  return g.hits.filter((h) => h.good).reduce((n, h) => n + h.m, 0);
}
export function next(g) {
  const p = g.players[g.turn];
  p.best = Math.max(p.best, turnGain(g));
  g.turn = (g.turn + 1) % g.players.length;
  g.hits = [];
  g.bust = false;
  g.start = null;
}
// En ligne : rejoue les fléchettes gardées par le serveur ([x, y] en dixièmes de millimètre).
export function replay(g, darts) {
  darts.forEach(([x, y]) => { if (turnOver(g)) next(g); dart(g, x / 10, y / 10); });
  return g;
}
export const thrown = (g) => g.players.reduce((n, p) => n + p.darts, 0);
// Le grand nombre d'un joueur : ce qu'il lui reste, ses points, ou son prochain numéro.
export const scoreOf = (g, p) => (GAMES[g.game].start ? p.left : g.game === "cricket" ? p.points : p.next >= WORLD_END ? "✓" : worldTarget(p));
// Les numéros utiles à celui qui joue (les autres s'éteignent sur la cible) ; null = toute la cible compte.
export function useful(g) {
  const p = g.players[g.turn];
  if (GAMES[g.game].start) return null;
  if (g.game === "world") return [worldTarget(p)];
  return CRICKET.filter((n) => !closed(p, n) || pays(g, n));
}
// Le chemin pour finir, au 301 et au 501.
export const wayOut = (g) => (GAMES[g.game].start && !turnOver(g) ? finish(g.players[g.turn].left, 3 - g.hits.length) : null);

// ---- La main ----
// Elle tremble : trois balancements mêlés, pour qu'on ne puisse pas l'apprendre par cœur. Elle se pose en une demi-seconde et fatigue après deux secondes.
// Réglé après l'essai de Mehdi (« trop facile, sans faute », 14:24) : un joueur simulé touche la case visée 8 fois sur 10, le triple visé 2 fois sur 10.
export function sway(t, seed) {
  const a = 28 * (1 + 2.2 * Math.exp(-t / 0.35)) + Math.max(0, t - 2) * 9;
  const w = 3.4 * t;
  return [a * (0.5 * Math.sin(w + seed) + 0.32 * Math.sin(1.73 * w + seed * 2.1) + 0.25 * Math.sin(2.9 * w + seed * 3.7)), a * (0.5 * Math.sin(1.13 * w + seed * 3) + 0.32 * Math.sin(1.91 * w + seed * 1.3) + 0.25 * Math.sin(3.1 * w + seed * 0.7))];
}
// Plus le viseur bouge vite (mm par seconde) au moment de lâcher, plus la fléchette s'écarte.
export const scatter = (speed) => 2.5 + Math.min(300, speed) * 0.035;
export const gauss = (rnd = Math.random) => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());

// ---- Les adversaires ----
// Trois forces (écart moyen en mm), deux visages : BibAI dans BibaPlay, les clients de mon bar dans BarLife (Mehdi, 14:55 : un client n'a pas de sens hors de BarLife).
export const SPREAD = { easy: 42, medium: 25, hard: 14 };
export const CLIENTS = {
  tourist: { name: "Touriste", the: "le touriste", text: "C'est sa première fois", level: "easy", hours: 0.15, min: 5 },
  fan: { name: "Supporter", the: "le supporter", text: "Il se débrouille", level: "medium", hours: 0.3, min: 10 },
  regular: { name: "Habitué", the: "l'habitué", text: "Il joue tous les soirs", level: "hard", hours: 0.6, min: 20 },
};
function aimOf(g, spread) {
  const p = g.players[g.turn];
  const sharp = spread <= 30; // assez précis pour tenter les triples
  if (g.game === "world") return { n: worldTarget(p), m: p.next > 20 ? 2 : sharp && p.next < 20 ? 3 : 1 };
  if (g.game === "cricket") {
    const lead = Math.max(0, ...g.players.filter((_, i) => i !== g.turn).map((o) => o.points));
    const rich = CRICKET.filter((n) => pays(g, n));
    const open = CRICKET.filter((n) => !closed(p, n));
    const n = (p.points < lead && rich.length) || !open.length ? rich[0] : open[0];
    return { n: n || 20, m: n === BULL ? 2 : sharp ? 3 : 1 };
  }
  const way = p.left <= 110 ? finish(p.left, 3 - g.hits.length) || finish(p.left, 3) : null;
  if (way) return way[0];
  return sharp ? { n: 20, m: 3 } : { n: BULL, m: 2 };
}
export function robot(g, level, rnd = Math.random) {
  const spread = SPREAD[level];
  const [x, y] = spotOf(aimOf(g, spread));
  return [x + gauss(rnd) * spread, y + gauss(rnd) * spread];
}

// ---- Dans BarLife : `bar.darts` = { day, won : les clients battus ce jour-là }. Battre un client rapporte une fois par jour. ----
export const newDarts = () => ({ day: "", won: [] });
export const readDarts = (raw) => (raw && typeof raw.day === "string" && Array.isArray(raw.won) ? { day: raw.day, won: Object.keys(CLIENTS).filter((k) => raw.won.includes(k)) } : newDarts());
export const wonToday = (d, day) => (d.day === day ? d.won : []);
export const prizeOf = (client, sales) => Math.max(CLIENTS[client].min, Math.round(CLIENTS[client].hours * sales));
