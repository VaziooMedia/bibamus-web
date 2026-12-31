// ============================================================
// BarLife (BibaPlay) : le jeu du bar qui grandit. ESSAI (2026-12-31), règles complètes proposées dans docs/JEU-DU-BAR.md.
// Ici : le calcul pur (aucun affichage, aucun stockage). L'écran est dans components/BarLifeScreen.jsx.
//
// L'essai contient la pièce « Bar » (8 objets) et la « Salle de jeux » (4 jeux payants, à ouvrir), 5 niveaux chacun. Pas de Fizz, pas de serveur : tout reste sur l'appareil.
// Un objet rapporte (base × niveau) par heure. La caisse se remplit pendant 8 heures au plus après le dernier encaissement, et 2 heures de plus par personne engagée.
// La Terrasse et la Cuisine (2026-12-31) s'ouvrent avec des Fizz : `bar.rooms` vient du serveur (data/barLifeSave.js), jamais de la partie elle-même.
// Les jeux de bar (idée de Mehdi, 2026-12-31, 17:58) : un investissement ; ils rapportent parce qu'on paie pour jouer (leur base), et ils amènent du monde
// (chaque jeu installé, fléchettes comprises, ajoute CROWD_BONUS aux ventes des objets de la pièce Bar).
// Le personnel a un salaire par heure (demande de Mehdi, 2026-12-31, 17:50). Chaque personne engagée fait vendre 20 % de plus.
// Les niveaux d'embauche garantissent que ces ventes dépassent toujours le salaire : on ne peut pas engager à perte.
// Les salaires ne courent que tant que la caisse tourne : une absence ne fait jamais perdre d'argent.
// Chaque bar a son nom et son personnel (prénoms choisis par le joueur) : plus tard, un joueur aura plusieurs bars.
// `now` (millisecondes) est toujours donné par l'appelant : le calcul ne lit jamais l'horloge lui-même.
// ============================================================

export const MAX_LEVEL = 5;
export const CAP_HOURS = 8;
export const HOURS_PER_STAFF = 2;
export const CROWD_BONUS = 0.05;
export const GAMES_ROOM = { level: 6, price: 8000 };
export const MENU_POINT = 5; // la carte des boissons : chaque point (checké, noté, fiche complétée) rapporte 5 par heure, sans le personnel. `bar.menu` = le nombre de points, lu sur le serveur.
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
  { id: "darts", name: "Fléchettes", base: 180, hours: 27, game: true },
  { id: "jukebox", name: "Juke-box", base: 240, hours: 40 },
  { id: "kicker", name: "Kicker", base: 160, hours: 22, room: "games", game: true },
  { id: "pinball", name: "Flipper", base: 210, hours: 30, room: "games", game: true },
  { id: "pool", name: "Billard", base: 280, hours: 42, room: "games", game: true },
  { id: "arcade", name: "Borne d'arcade", base: 360, hours: 56, room: "games", game: true },
  { id: "decktables", name: "Tables de jardin", base: 110, hours: 15, room: "terrace" },
  { id: "parasols", name: "Parasols", base: 150, hours: 22, room: "terrace" },
  { id: "lights", name: "Guirlande lumineuse", base: 200, hours: 31, room: "terrace" },
  { id: "brazier", name: "Brasero", base: 270, hours: 43, room: "terrace" },
  { id: "stove", name: "Fourneau", base: 180, hours: 25, room: "kitchen" },
  { id: "fryer", name: "Friteuse", base: 240, hours: 35, room: "kitchen" },
  { id: "oven", name: "Four à pizza", base: 320, hours: 47, room: "kitchen" },
  { id: "fridge", name: "Frigo", base: 400, hours: 62, room: "kitchen" },
];
// Le personnel, dans l'ordre d'embauche. Le premier est là dès l'ouverture. `level` : le niveau du bar qu'il faut atteindre ; `wage` : son salaire par heure.
export const STAFF = [
  { role: "Barman", level: 1, price: 0, wage: 10 },
  { role: "Barmaid", level: 4, price: 2000, wage: 30 },
  { role: "Serveur", level: 8, price: 15000, wage: 120 },
];
// Le personnel d'une pièce (une personne par pièce, à engager une fois la pièce ouverte). Rangé dans `bar.crew` : { terrace: "prénom", kitchen: "prénom" }.
export const ROOM_STAFF = {
  terrace: { role: "Serveuse", level: 9, price: 20000, wage: 150 },
  kitchen: { role: "Cuisinier", level: 10, price: 30000, wage: 200 },
};
export const FIZZ_ROOMS = { terrace: { name: "Terrasse" }, kitchen: { name: "Cuisine" } }; // leur prix en Fizz : src/data/fizzAmounts.js (réglé dans la Gestion)
export const hasRoom = (bar, room) => bar.rooms.includes(room);
export const withRooms = (bar, rooms) => ({ ...bar, rooms: (Array.isArray(rooms) ? rooms : []).filter((r) => FIZZ_ROOMS[r]) });
export const cleanName = (text) => String(text || "").replace(/\s+/g, " ").trim().slice(0, NAME_MAX);
export const OBJECT = Object.fromEntries(OBJECTS.map((o) => [o.id, o]));

export function newBar(now) {
  return { v: 1, name: "", staff: [""], crew: {}, menu: 0, rooms: [], games: false, rush: null, days: [], cash: 700, levels: { counter: 1 }, pending: 0, from: now, last: now };
}

export const levelOf = (bar, id) => bar.levels[id] || 0;
// Le monde amené par les jeux installés : il fait vendre plus dans la pièce Bar (pas aux jeux eux-mêmes).
export const crowdFactor = (bar) => 1 + CROWD_BONUS * OBJECTS.filter((o) => o.game && levelOf(bar, o.id) > 0).length;
export const objectFactor = (bar, id) => (OBJECT[id].room || OBJECT[id].game ? 1 : crowdFactor(bar));
// Ventes des objets par heure, sans le personnel ; puis avec lui ; puis salaires retirés (ce qui entre vraiment en caisse).
export const objectSales = (bar) => OBJECTS.reduce((sum, o) => sum + o.base * levelOf(bar, o.id) * objectFactor(bar, o.id), 0);
export const hiredCount = (bar) => bar.staff.length - 1 + Object.keys(bar.crew).length; // les personnes engagées, sans le premier barman
export const staffFactor = (bar) => 1 + STAFF_BONUS * hiredCount(bar);
export const wagesPerHour = (bar) => bar.staff.reduce((sum, _, i) => sum + STAFF[i].wage, 0) + Object.keys(bar.crew).reduce((sum, r) => sum + ROOM_STAFF[r].wage, 0);
export const ratePerHour = (bar) => Math.round(objectSales(bar) * staffFactor(bar)) + MENU_POINT * bar.menu - wagesPerHour(bar);
// Ce que rapporte et coûte une personne par heure (le premier barman ne fait que tenir le bar : aucune vente en plus).
export const staffSales = (bar, i) => (i === 0 ? 0 : Math.round(objectSales(bar) * STAFF_BONUS));
export const upgradesDone = (bar) => OBJECTS.reduce((sum, o) => sum + levelOf(bar, o.id), 0);
export const barLevel = (bar) => 1 + Math.floor((upgradesDone(bar) - 1) / 3);
// Tout est au maximum dans les pièces ouvertes (il reste peut-être une pièce à ouvrir).
export const isMaxed = (bar) => OBJECTS.every((o) => levelOf(bar, o.id) >= MAX_LEVEL || (o.room === "games" ? !bar.games : o.room && !bar.rooms.includes(o.room)));
export const isComplete = (bar) => OBJECTS.every((o) => levelOf(bar, o.id) >= MAX_LEVEL);
export const priceOf = (bar, id) => (levelOf(bar, id) >= MAX_LEVEL ? null : OBJECT[id].base * (levelOf(bar, id) + 1) * OBJECT[id].hours);
// Un objet s'installe quand le précédent de sa pièce est là ; ceux de la Salle de jeux, quand elle est ouverte.
export const isAvailable = (bar, id) => {
  const room = OBJECT[id].room;
  if (room && !(room === "games" ? bar.games : hasRoom(bar, room))) return false;
  const mates = OBJECTS.filter((o) => o.room === OBJECT[id].room);
  const i = mates.findIndex((o) => o.id === id);
  return i === 0 || levelOf(bar, mates[i - 1].id) > 0;
};
export const gamesReady = (bar) => !bar.games && barLevel(bar) >= GAMES_ROOM.level;
export function openGames(bar) {
  return gamesReady(bar) && bar.cash >= GAMES_ROOM.price ? { ...bar, games: true, cash: bar.cash - GAMES_ROOM.price } : bar;
}
export const canBuy = (bar, id) => isAvailable(bar, id) && priceOf(bar, id) !== null && bar.cash >= priceOf(bar, id);

// Ajoute à la caisse ce qui a été gagné depuis le dernier calcul. Une horloge reculée ne retire rien.
export const capHours = (bar) => CAP_HOURS + HOURS_PER_STAFF * hiredCount(bar);
// Le coup de feu (payé en Fizz, une fois par jour) : ventes doublées pendant 4 heures. `bar.rush` = { to: sa fin, donnée par le serveur ; at: jusqu'où le gain en plus est déjà compté }.
// Ce gain s'ajoute à la caisse même si elle est pleine : on ne paie jamais des Fizz pour rien.
export const RUSH = { hours: 4 }; // son prix en Fizz : src/data/fizzAmounts.js (réglé dans la Gestion)
export const rushExtra = (bar) => ratePerHour(bar) + wagesPerHour(bar); // les ventes, sans retirer les salaires une deuxième fois
export const rushOn = (bar, now) => !!bar.rush && now < bar.rush.to;
export function withRush(bar, to, now) {
  if (!Number.isFinite(to) || (bar.rush && bar.rush.to === to)) return bar;
  return { ...settle(bar, now), rush: { to, at: to - RUSH.hours * HOUR } };
}
function settle(bar0, now) {
  const until = bar0.rush ? Math.max(bar0.rush.at, Math.min(now, bar0.rush.to)) : 0;
  const bar = bar0.rush && until > bar0.rush.at ? { ...bar0, pending: bar0.pending + (rushExtra(bar0) * (until - bar0.rush.at)) / HOUR, rush: { ...bar0.rush, at: until } } : bar0;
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
// La carte a changé : ce qui est déjà gagné l'est à l'ancien tarif.
export const withMenu = (bar, points, now) => (points === bar.menu ? bar : { ...settle(bar, now), menu: points });
export const crewReady = (bar, room) => hasRoom(bar, room) && bar.crew[room] === undefined && barLevel(bar) >= ROOM_STAFF[room].level;
export function hireCrew(bar, room, now) {
  if (!crewReady(bar, room) || bar.cash < ROOM_STAFF[room].price) return bar;
  const s = settle(bar, now);
  return { ...s, cash: s.cash - ROOM_STAFF[room].price, crew: { ...s.crew, [room]: "" }, last: Math.max(s.last, now) };
}
export const renameCrew = (bar, room, name) => ({ ...bar, crew: { ...bar.crew, [room]: cleanName(name) } });
export const renameBar = (bar, name) => ({ ...bar, name: cleanName(name) });
export const renameStaff = (bar, i, name) => ({ ...bar, staff: bar.staff.map((n, k) => (k === i ? cleanName(name) : n)) });

// ---- Les événements BibaCal (idée de Mehdi, 2026-12-31, 17:55 et 17:58) ----
// Un événement où j'ai répondu « On Fire ! » remplit le bar : ventes × 2 (privé) ou × 3 (public). « On Fire ! » seul donne la moitié du bonus, le check du Lieu pendant
// l'événement donne le reste ; sans Lieu de BibAtlas, « On Fire ! » donne tout. Le gain se touche À LA FIN de l'événement, en plus de la caisse (jamais perdu si elle est pleine).
// Un seul événement par jour, le meilleur. Liste lue par data/barLifeEvents.js : { id, isPublic, title, day, from, to, endsAt, hasVenue, checked }.
export const EVENT_FACTOR = { public: 3, private: 2 };
export const eventFull = (ev) => !ev.hasVenue || ev.checked;
export const eventMax = (ev) => (ev.isPublic ? EVENT_FACTOR.public : EVENT_FACTOR.private);
export const eventFactor = (ev) => (eventFull(ev) ? eventMax(ev) : 1 + (eventMax(ev) - 1) / 2);
export const eventBonus = (bar, ev) => Math.round((objectSales(bar) * staffFactor(bar) * (eventFactor(ev) - 1) * Math.max(0, ev.to - ev.from)) / HOUR);
const best = (bar, list) => list.reduce((a, ev) => (!a || eventBonus(bar, ev) > eventBonus(bar, a) ? ev : a), null);
export const currentEvent = (bar, events, now) => best(bar, events.filter((ev) => !bar.days.includes(ev.day) && ev.from <= now && now < ev.to));
// Le plus ancien jour dont tous les événements sont finis et pas encore encaissé.
export function eventToCollect(bar, events, now) {
  const day = [...new Set(events.map((ev) => ev.day))].sort().find((d) => !bar.days.includes(d) && events.every((ev) => ev.day !== d || ev.endsAt <= now));
  return day ? best(bar, events.filter((ev) => ev.day === day)) : null;
}
export function collectEvent(bar, ev) {
  if (bar.days.includes(ev.day)) return bar;
  return { ...bar, cash: bar.cash + eventBonus(bar, ev), days: [...bar.days, ev.day].slice(-30) };
}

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
  const crew = {};
  Object.keys(ROOM_STAFF).forEach((r) => {
    if (raw.crew && typeof raw.crew[r] === "string") crew[r] = cleanName(raw.crew[r]);
  });
  return { v: 1, name: cleanName(raw.name), staff, crew, menu: Number.isInteger(raw.menu) && raw.menu > 0 ? raw.menu : 0, rooms: Array.isArray(raw.rooms) ? raw.rooms.filter((r) => FIZZ_ROOMS[r]) : [], games: raw.games === true, rush: raw.rush && Number.isFinite(raw.rush.to) && Number.isFinite(raw.rush.at) ? { to: raw.rush.to, at: raw.rush.at } : null, days: Array.isArray(raw.days) ? raw.days.filter((d) => typeof d === "string").slice(-30) : [], cash: Math.max(0, raw.cash), levels, pending: Math.max(0, raw.pending), from, last: Math.min(raw.last, now) };
}
