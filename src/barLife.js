// ============================================================
// BarLife (BibaPlay) : le jeu du bar qui grandit. ESSAI (2026-12-31), règles complètes proposées dans docs/JEU-DU-BAR.md.
// Ici : le calcul pur (aucun affichage, aucun stockage). L'écran est dans components/BarLifeScreen.jsx.
//
// L'essai ne contient que la pièce « Bar » : 8 objets, 5 niveaux chacun. Pas de Fizz, pas de serveur : tout reste sur l'appareil.
// Un objet rapporte (base × niveau) par heure. La caisse se remplit pendant 8 heures au plus après le dernier encaissement, et 2 heures de plus par personne engagée.
// Le personnel a un salaire par heure (demande de Mehdi, 2026-12-31, 17:50). Chaque personne engagée fait vendre 20 % de plus.
// Les niveaux d'embauche garantissent que ces ventes dépassent toujours le salaire : on ne peut pas engager à perte.
// Les salaires ne courent que tant que la caisse tourne : une absence ne fait jamais perdre d'argent.
// Chaque bar a son nom et son personnel (prénoms choisis par le joueur) : plus tard, un joueur aura plusieurs bars.
// `now` (millisecondes) est toujours donné par l'appelant : le calcul ne lit jamais l'horloge lui-même.
// ============================================================

export const MAX_LEVEL = 5;
export const CAP_HOURS = 8;
export const HOURS_PER_STAFF = 2;
export const STAFF_BONUS = 0.2;
export const NAME_MAX = 18;
const HOUR = 3600 * 1000;

// `hours` : le prix d'un niveau = ce que ce niveau rapporte en `hours` heures. Plus on avance, plus c'est long à rembourser.
export const OBJECTS = [
  { id: "counter", name: "Comptoir", base: 30, hours: 2 },
  { id: "stools", name: "Tabourets", base: 40, hours: 3 },
  { id: "shelf", name: "Étagère à boissons", base: 55, hours: 5 },
  { id: "tap", name: "Pompe", base: 75, hours: 8 },
  { id: "coffee", name: "Machine à café", base: 100, hours: 12 },
  { id: "tables", name: "Tables", base: 135, hours: 18 },
  { id: "darts", name: "Fléchettes", base: 180, hours: 27 },
  { id: "jukebox", name: "Juke-box", base: 240, hours: 40 },
];
// Le personnel, dans l'ordre d'embauche. Le premier est là dès l'ouverture. `level` : le niveau du bar qu'il faut atteindre ; `wage` : son salaire par heure.
export const STAFF = [
  { role: "Barman", level: 1, price: 0, wage: 10 },
  { role: "Barmaid", level: 4, price: 2000, wage: 30 },
  { role: "Serveur", level: 8, price: 15000, wage: 120 },
];
export const cleanName = (text) => String(text || "").replace(/\s+/g, " ").trim().slice(0, NAME_MAX);
export const OBJECT = Object.fromEntries(OBJECTS.map((o) => [o.id, o]));

export function newBar(now) {
  return { v: 1, name: "", staff: [""], cash: 700, levels: { counter: 1 }, pending: 0, from: now, last: now };
}

export const levelOf = (bar, id) => bar.levels[id] || 0;
// Ventes des objets par heure, sans le personnel ; puis avec lui ; puis salaires retirés (ce qui entre vraiment en caisse).
export const objectSales = (bar) => OBJECTS.reduce((sum, o) => sum + o.base * levelOf(bar, o.id), 0);
export const staffFactor = (bar) => 1 + STAFF_BONUS * (bar.staff.length - 1);
export const wagesPerHour = (bar) => bar.staff.reduce((sum, _, i) => sum + STAFF[i].wage, 0);
export const ratePerHour = (bar) => Math.round(objectSales(bar) * staffFactor(bar)) - wagesPerHour(bar);
// Ce que rapporte et coûte une personne par heure (le premier barman ne fait que tenir le bar : aucune vente en plus).
export const staffSales = (bar, i) => (i === 0 ? 0 : Math.round(objectSales(bar) * STAFF_BONUS));
export const upgradesDone = (bar) => OBJECTS.reduce((sum, o) => sum + levelOf(bar, o.id), 0);
export const barLevel = (bar) => 1 + Math.floor((upgradesDone(bar) - 1) / 3);
export const isComplete = (bar) => OBJECTS.every((o) => levelOf(bar, o.id) >= MAX_LEVEL);
export const priceOf = (bar, id) => (levelOf(bar, id) >= MAX_LEVEL ? null : OBJECT[id].base * (levelOf(bar, id) + 1) * OBJECT[id].hours);
// Un objet s'installe quand le précédent est là.
export const isAvailable = (bar, id) => {
  const i = OBJECTS.findIndex((o) => o.id === id);
  return i === 0 || levelOf(bar, OBJECTS[i - 1].id) > 0;
};
export const canBuy = (bar, id) => isAvailable(bar, id) && priceOf(bar, id) !== null && bar.cash >= priceOf(bar, id);

// Ajoute à la caisse ce qui a été gagné depuis le dernier calcul. Une horloge reculée ne retire rien.
export const capHours = (bar) => CAP_HOURS + HOURS_PER_STAFF * (bar.staff.length - 1);
function settle(bar, now) {
  const end = Math.min(now, bar.from + capHours(bar) * HOUR);
  const gained = Math.max(0, end - bar.last);
  return { ...bar, pending: bar.pending + (ratePerHour(bar) * gained) / HOUR, last: Math.max(bar.last, end) };
}
export const pendingAt = (bar, now) => Math.floor(settle(bar, now).pending);
export const isFull = (bar, now) => now >= bar.from + capHours(bar) * HOUR;

export function collect(bar, now) {
  const s = settle(bar, now);
  const got = Math.floor(s.pending);
  if (got < 1) return bar;
  return { ...s, cash: s.cash + got, pending: 0, from: now, last: now };
}
export function buy(bar, id, now) {
  if (!canBuy(bar, id)) return bar;
  const s = settle(bar, now); // ce qui est déjà gagné l'est à l'ancien tarif
  return { ...s, cash: s.cash - priceOf(bar, id), levels: { ...s.levels, [id]: levelOf(bar, id) + 1 } };
}

// La prochaine personne à engager (null si l'équipe est complète) ; `ready` : le bar a le niveau qu'il faut.
export function nextHire(bar) {
  const i = bar.staff.length;
  return i < STAFF.length ? { ...STAFF[i], index: i, ready: barLevel(bar) >= STAFF[i].level } : null;
}
export function hire(bar, now) {
  const h = nextHire(bar);
  if (!h || !h.ready || bar.cash < h.price) return bar;
  const s = settle(bar, now); // les heures déjà perdues (caisse pleine) ne reviennent pas
  return { ...s, cash: s.cash - h.price, staff: [...s.staff, ""], last: Math.max(s.last, now) };
}
export const renameBar = (bar, name) => ({ ...bar, name: cleanName(name) });
export const renameStaff = (bar, i, name) => ({ ...bar, staff: bar.staff.map((n, k) => (k === i ? cleanName(name) : n)) });

// Relit une partie enregistrée ; null si elle est illisible.
export function readBar(raw, now) {
  if (!raw || typeof raw !== "object" || !raw.levels || !Number.isFinite(raw.cash) || !Number.isFinite(raw.from) || !Number.isFinite(raw.last) || !Number.isFinite(raw.pending)) return null;
  const levels = {};
  OBJECTS.forEach((o) => {
    const n = Math.floor(Number(raw.levels[o.id]) || 0);
    if (n > 0) levels[o.id] = Math.min(MAX_LEVEL, n);
  });
  if (!levels.counter) return null;
  // Dates dans le futur (horloge avancée puis remise) : on repart de maintenant, sans rien perdre d'autre.
  const from = Math.min(raw.from, now);
  // Parties d'avant les noms (essai du 2026-12-31) : pas de nom, un barman.
  const staff = Array.isArray(raw.staff) && raw.staff.length ? raw.staff.slice(0, STAFF.length).map(cleanName) : [""];
  return { v: 1, name: cleanName(raw.name), staff, cash: Math.max(0, raw.cash), levels, pending: Math.max(0, raw.pending), from, last: Math.min(raw.last, now) };
}
