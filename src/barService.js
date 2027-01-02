// BarLife : le service. On ouvre son bar 90 secondes et on sert soi-même (Mehdi, 2027-01-02, 13:02 ; il remplace le coup de feu). Règles et chiffres : docs/JEU-DU-BAR.md.
// Ce fichier est le jeu sans dessin : `newGame`, `step` et les gestes changent la partie `g` sur place, 60 fois par seconde. Ce qui touche la partie enregistrée (`bar.service`) est à la fin.
// Dessins : barServiceArt.js ; écran : components/BarService.jsx.
import { dayKey } from "./barDaily.js";

// Un prix est un nombre de points : les Fizz viennent à la fin, selon les ventes du bar. `time` : secondes de préparation, selon le niveau de l'objet `of`.
export const ITEMS = {
  beer: { name: "Bière", price: 5, of: "tap" },
  soda: { name: "Limo", price: 4, time: [0.35] },
  wine: { name: "Vin", price: 6, time: [0, 0.9, 0.8, 0.7, 0.6, 0.45], of: "shelf" },
  coffee: { name: "Café", price: 5, time: [0, 2.6, 2.2, 1.8, 1.5, 1.2], of: "coffee" },
  fries: { name: "Frites", price: 9, time: [0, 4, 3.5, 3.1, 2.7, 2.4], of: "fryer" },
};
export const ORDER = ["beer", "soda", "wine", "coffee", "fries"];
// Les clients : patience en secondes, ce qu'ils commandent (poids), combien de choses au maximum, pourboire.
export const WHO = {
  regular: { name: "Habitué", text: "Patient, il prend presque toujours une bière", wait: 27, likes: { beer: 5, soda: 1, coffee: 1, fries: 1 }, max: 1, tip: 0.8 },
  tourist: { name: "Touriste", text: "Il goûte à tout", wait: 23, likes: { beer: 3, soda: 3, wine: 2, coffee: 2, fries: 3 }, max: 2, tip: 0.5 },
  elder: { name: "Aîné", text: "Il a le temps, et il aime le café", wait: 30, likes: { coffee: 5, wine: 2, soda: 1, beer: 1 }, max: 2, tip: 0.5 },
  worker: { name: "After-work", text: "Pressé, mais il laisse de gros pourboires", wait: 15, likes: { beer: 4, wine: 3, soda: 1, fries: 2 }, max: 2, tip: 1 },
  fan: { name: "Supporter", text: "Ils arrivent à trois et boivent surtout de la bière", wait: 20, likes: { beer: 6, soda: 1, fries: 3 }, max: 2, tip: 0.6 },
};
// Les ambiances. `gap` : secondes entre deux clients ; `waves` : quand un groupe de trois supporters arrive ; `par` : les points d'un service bien joué ; `need` : les étoiles pour l'ouvrir.
// Leurs trois étoiles : `perfect` bières parfaites, aucun client perdu, `streak` clients servis d'affilée.
export const NIGHTS = [
  { id: "calm", name: "Soirée calme", who: { regular: 3, tourist: 2 }, gap: 4.3, par: 240, need: 0, perfect: 6, streak: 12, big: 0 },
  { id: "sunday", name: "Dimanche après-midi", who: { elder: 4, tourist: 2 }, gap: 4, par: 270, need: 2, perfect: 3, streak: 15, big: 0 },
  { id: "afterwork", name: "After-work", who: { worker: 4, regular: 1 }, gap: 3.3, par: 480, need: 4, perfect: 9, streak: 18, big: 0 },
  { id: "match", name: "Jour de match", who: { fan: 3, regular: 2 }, gap: 4.6, waves: [22, 50, 76], par: 400, need: 7, perfect: 14, streak: 20, big: 0 },
  { id: "saturday", name: "Samedi soir", who: { worker: 2, tourist: 3, fan: 1, regular: 1, elder: 1 }, gap: 2.9, waves: [60], par: 500, need: 10, perfect: 11, streak: 25, big: 0.25 },
  { id: "allnight", name: "Nuit blanche", who: { worker: 3, tourist: 2, fan: 2, regular: 1 }, gap: 2.4, waves: [30, 70], par: 600, need: 13, perfect: 16, streak: 30, big: 0.3 },
];
export const LENGTH = 90;
export const TRAY = 4;
const POUR = [1.9, 1.7, 1.45, 1.2, 1, 0.85]; // secondes pour remplir un verre, selon le niveau de la Pompe (0 : pas encore achetée, le bar sert quand même)
export const ZONE = [89, 88, 86, 84, 82, 80]; // à partir d'ici la bière est parfaite, jusqu'à 100
const MATE = [0, 7, 4.5]; // la barmaid sert toute seule une boisson sans bière, toutes les… secondes ; le serveur l'aide
const SEATS = [3, 3, 4, 4, 5, 5]; // selon le niveau des Tabourets

// Ce que mon bar apporte au service.
export const gearOf = (bar) => {
  const L = (id) => bar.levels[id] || 0;
  return { tap: L("tap"), shelf: L("shelf"), coffee: L("coffee"), fryer: bar.rooms.includes("kitchen") ? L("fryer") : 0, stools: L("stools"), mate: Math.min(2, Math.max(0, bar.staff.length - 1)) };
};
export const itemsOf = (gear) => ORDER.filter((i) => i === "beer" || i === "soda" || gear[ITEMS[i].of] > 0);

const pick = (weights, rnd) => {
  const list = Object.entries(weights);
  let r = rnd() * list.reduce((n, [, w]) => n + w, 0);
  for (const [k, w] of list) if ((r -= w) < 0) return k;
  return list[0][0];
};

export function newGame(night, gear, rnd = Math.random) {
  return {
    night, gear, rnd, t: 0, next: 0.8, waves: [...(night.waves || [])], queue: [], seats: Array(SEATS[gear.stools]).fill(null),
    items: itemsOf(gear), tray: [], pour: { fill: 0, hold: false, spill: 0 }, work: {}, mate: 3,
    points: 0, served: 0, lost: 0, streak: 0, best: 0, perfect: 0, beers: 0, events: [], over: false, id: 0,
  };
}
export const say = (g, type, data = {}) => g.events.push({ type, ...data });
function customer(g, kind) {
  const k = WHO[kind];
  const likes = Object.fromEntries(Object.entries(k.likes).filter(([i]) => g.items.includes(i)));
  const size = k.max > 1 && g.rnd() < (g.night.need === 0 ? 0.25 : 0.45) ? (g.rnd() < g.night.big ? 3 : 2) : 1;
  const wants = Array.from({ length: size }, () => ({ item: pick(likes, g.rnd), done: false }));
  return { id: ++g.id, kind, look: Math.floor(g.rnd() * 7), wants, wait: k.wait, left: k.wait, phase: "in", at: 0, pay: 0, perfect: 0 };
}
function put(g, item, perfect = false) {
  if (g.tray.length >= TRAY) return false;
  g.tray.push({ id: ++g.id, item, perfect, at: g.t });
  say(g, "ready", { item, perfect });
  return true;
}
// Toucher un poste (tout sauf la pompe).
export function press(g, item) {
  if (!g.items.includes(item) || item === "beer") return;
  const w = g.work[item];
  if (!w) g.work[item] = { left: timeOf(g, item), total: timeOf(g, item), ready: false };
  else if (w.ready && put(g, item)) delete g.work[item];
}
const timeOf = (g, item) => { const t = ITEMS[item].time; return t[ITEMS[item].of ? g.gear[ITEMS[item].of] : 0]; };
// La pompe : on maintient, on lâche.
export function hold(g) { if (!g.pour.spill && g.tray.length < TRAY) g.pour.hold = true; else if (g.tray.length >= TRAY) say(g, "full"); }
export function release(g) {
  const p = g.pour;
  if (!p.hold) return;
  p.hold = false;
  if (p.fill < 70) return; // pas assez rempli : on peut continuer
  const perfect = p.fill >= ZONE[g.gear.tap] && p.fill <= 100;
  put(g, "beer", perfect);
  g.beers++;
  if (perfect) g.perfect++;
  p.fill = 0;
}
// Toucher un client : il prend tout ce qu'il attend sur le plateau. `mate` : la barmaid lui sert cette boisson ; `only` : il ne prend que cette place du plateau.
export function give(g, seat, mate = null, only = -1) {
  const c = g.seats[seat];
  if (!c || c.phase === "out") return false;
  let n = 0;
  for (const w of c.wants) {
    if (w.done) continue;
    if (mate) { if (w.item === mate && !n) { w.done = true; n++; } continue; }
    const i = only < 0 ? g.tray.findIndex((t) => t.item === w.item) : !n && g.tray[only].item === w.item ? only : -1;
    if (i < 0) continue;
    if (g.tray[i].perfect) c.perfect++;
    g.tray.splice(i, 1);
    w.done = true;
    n++;
  }
  if (!n) { say(g, "nothing", { seat }); return false; }
  if (c.wants.every((w) => w.done)) {
    g.streak++;
    g.best = Math.max(g.best, g.streak);
    const price = c.wants.reduce((s, w) => s + ITEMS[w.item].price, 0);
    const tip = (price * WHO[c.kind].tip * (c.left / c.wait) + 2 * c.perfect) * (1 + Math.min(20, g.streak) * 0.05);
    c.pay = Math.round(price + tip);
    g.points += c.pay;
    g.served++;
    c.phase = "out"; c.at = 0; c.happy = true;
    say(g, "paid", { seat, pay: c.pay });
  } else { c.left = Math.min(c.wait, c.left + c.wait * 0.2); say(g, "part", { seat }); }
  return true;
}
// Toucher une chose du plateau la sert au client le plus pressé qui l'attend (réflexe de Mehdi, 2027-01-02, 14:02). Faux si personne n'en veut.
export function serve(g, i) {
  const { item } = g.tray[i];
  const seat = g.seats.map((c, k) => ({ c, k })).filter(({ c }) => c && c.phase !== "out" && c.wants.some((w) => !w.done && w.item === item)).sort((a, b) => a.c.left - b.c.left)[0];
  return !!seat && give(g, seat.k, null, i);
}
export const bin = (g, i) => { g.tray.splice(i, 1); };
export function step(g, dt) {
  if (g.over) return;
  g.t += dt;
  const open = g.t < LENGTH;
  if (open) {
    if (g.waves.length && g.t >= g.waves[0]) { g.waves.shift(); for (let i = 0; i < 3; i++) g.queue.push("fan"); say(g, "wave"); }
    if ((g.next -= dt) <= 0) { if (g.queue.length < 3) g.queue.push(pick(g.night.who, g.rnd)); g.next = g.night.gap * (0.75 + 0.5 * g.rnd()); }
  } else g.queue = [];
  if (g.queue.length) { const free = g.seats.map((s, i) => (s ? -1 : i)).filter((i) => i >= 0); if (free.length) g.seats[free[Math.floor(g.rnd() * free.length)]] = customer(g, g.queue.shift()); }
  g.seats.forEach((c, i) => {
    if (!c) return;
    c.at += dt;
    if (c.phase === "in" && c.at > 0.45) { c.phase = "wait"; c.at = 0; }
    if (c.phase === "wait" && (c.left -= dt) <= 0) { c.phase = "out"; c.at = 0; c.happy = false; g.lost++; g.streak = 0; say(g, "lost", { seat: i }); }
    if (c.phase === "out" && c.at > 0.9) g.seats[i] = null;
  });
  const p = g.pour;
  if (p.spill) p.spill = Math.max(0, p.spill - dt);
  else if (p.hold) { p.fill += (100 * dt) / POUR[g.gear.tap]; if (p.fill >= 114) { p.hold = false; p.fill = 0; p.spill = 0.9; say(g, "spill"); } }
  for (const [item, w] of Object.entries(g.work)) {
    w.left -= dt;
    if (!w.ready && w.left <= 0) { w.ready = true; w.left = item === "fries" ? 6 : 0; if (item !== "fries" && put(g, item)) delete g.work[item]; }
    else if (w.ready && item === "fries" && w.left <= 0) { delete g.work[item]; say(g, "burnt"); }
    else if (w.ready && item !== "fries" && put(g, item)) delete g.work[item];
  }
  if (g.gear.mate) {
    if ((g.mate -= dt) <= 0) {
      const need = g.seats.map((c, i) => ({ c, i })).filter(({ c }) => c && c.phase === "wait").sort((a, b) => a.c.left - b.c.left)
        .flatMap(({ c, i }) => c.wants.filter((w) => !w.done && ["soda", "wine", "coffee"].includes(w.item)).map((w) => [i, w.item]))[0];
      if (need) { give(g, need[0], need[1]); g.mate = MATE[g.gear.mate]; say(g, "mate"); }
    }
  }
  if (!open && g.seats.every((s) => !s)) g.over = true;
}
// Les trois étoiles, dans l'ordre (un bit chacune dans `bar.service.stars`) : elles se gagnent en plusieurs fois.
export const goals = (night, g = null) => [
  { text: `${night.perfect} bières parfaites`, ok: !!g && g.perfect >= night.perfect },
  { text: "Aucun client perdu", ok: !!g && g.served > 0 && g.lost === 0 },
  { text: `${night.streak} clients servis d'affilée`, ok: !!g && g.best >= night.streak },
];

// ---- Dans la partie enregistrée : `bar.service` = { day, n : services finis ce jour-là ; stars : { ambiance : étoiles gagnées } ; best : { ambiance : meilleure série } } ----
export const newService = () => ({ day: "", n: 0, stars: {}, best: {} });
export const PAID = [1, 1, 1, 0.5, 0.25]; // les trois premiers services du jour paient plein
const PAID_LAST = 0.1;
export const MIN_WORTH = 20; // un petit bar gagne au moins ça
const MAX_OVER = 1.5; // très bien jouer paie jusqu'à 1,5 fois
export const servicesToday = (s, now) => (s.day === dayKey(now) ? s.n : 0);
export const paidShare = (n) => PAID[n] ?? PAID_LAST;
// Les Fizz d'un nombre de points. `sales` : les ventes du groupe en une heure.
export const payOf = (points, night, sales, share) => Math.floor(Math.max(MIN_WORTH, sales) * share * Math.min(MAX_OVER, points / night.par));
const bits = (n) => (n & 1) + ((n >> 1) & 1) + ((n >> 2) & 1);
export const starsOf = (s) => NIGHTS.reduce((n, k) => n + bits(s.stars[k.id] || 0), 0);
export const nightOpen = (s, night) => starsOf(s) >= night.need;
export function addService(s, g, now) {
  const { id } = g.night;
  const won = goals(g.night, g).reduce((n, o, i) => n | (o.ok ? 1 << i : 0), 0);
  return { day: dayKey(now), n: servicesToday(s, now) + 1, stars: { ...s.stars, [id]: (s.stars[id] || 0) | won }, best: { ...s.best, [id]: Math.max(s.best[id] || 0, g.best) } };
}
export function readService(raw) {
  const s = newService();
  if (!raw || typeof raw !== "object") return s;
  const whole = (n, max) => (Number.isInteger(n) && n > 0 ? Math.min(n, max) : 0);
  NIGHTS.forEach(({ id }) => {
    if (raw.stars && whole(raw.stars[id], 7)) s.stars[id] = whole(raw.stars[id], 7);
    if (raw.best && whole(raw.best[id], 999)) s.best[id] = whole(raw.best[id], 999);
  });
  return { ...s, day: typeof raw.day === "string" ? raw.day : "", n: whole(raw.n, 999) };
}
