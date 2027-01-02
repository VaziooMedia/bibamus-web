// ============================================================
// BarLife (BibaPlay) : le jeu du bar qui grandit. ESSAI (2026-12-31), règles complètes proposées dans docs/JEU-DU-BAR.md.
// Ici : le calcul pur (aucun affichage, aucun stockage). L'écran est dans components/BarLifeScreen.jsx.
//
// Depuis le 2027-01-01, ce bar est le « classique » d'un groupe ; les bars à thème sont dans barCity.js.
// L'essai contient la pièce « Bar » (8 objets) et la « Salle de jeux » (4 jeux payants, à ouvrir), 5 niveaux chacun. Pas de Fizz, pas de serveur : tout reste sur l'appareil.
// Un objet rapporte (base × niveau) par heure. La caisse se remplit pendant 8 heures au plus après le dernier encaissement, et 2 heures de plus par personne engagée.
// Une seule monnaie, les Fizz, mais deux caisses (Mehdi, 2027-01-01) : `bar.cash` = l'argent de la société ; le portefeuille privé est tenu par le serveur et ne sert qu'aux ouvertures et à la banque.
// La société paie tout le reste, Terrasse et Cuisine compris.
// Les jeux de bar (idée de Mehdi, 2026-12-31, 17:58) : un investissement ; ils rapportent parce qu'on paie pour jouer (leur base), et ils amènent du monde
// (chaque jeu installé, fléchettes comprises, ajoute CROWD_BONUS aux ventes des objets de la pièce Bar).
// Le personnel a un salaire par heure (demande de Mehdi, 2026-12-31, 17:50). Chaque personne engagée fait vendre 20 % de plus.
// Les niveaux d'embauche garantissent que ces ventes dépassent toujours le salaire : on ne peut pas engager à perte.
// Les salaires ne courent que tant que la caisse tourne : une absence ne fait jamais perdre d'argent.
// Chaque bar a son nom et son personnel (prénoms choisis par le joueur) : plus tard, un joueur aura plusieurs bars.
// `now` (millisecondes) est toujours donné par l'appelant : le calcul ne lit jamais l'horloge lui-même.
// ============================================================


import { GROUP_BARS, CITY_OBJECT, CREW, POSTS, cityCap, crewSales, hiredIn, DISTRICT, THEME, barHourly, barSales, barWorth, cityLevel, citySales, daysOpen, daysToSell, itemPrice, itemRefund, openPrice, openedBar, WALLS_HOURS, readWalls, wallsPrice, wallsWorth, newCity, readCity, settleBar, barFull } from "./barCity.js";
import { BET, BOOST_HOURS, BOOST_PCT, CASH_HOURS, LONGER_HOURS, NO_EFFECTS, RENOWN_MAX, RENOWN_PCT, boostedMs, dayKey, readEffects, situationOf } from "./barDaily.js";
import { newDarts, prizeOf, readDarts, wonToday } from "./darts.js";
import { addService, newService, paidShare, payOf, readService, servicesToday } from "./barService.js";
import { BATCHES, PACKS, STYLE, batchPrice, beerSales, canBrew, newBatch, styleOf, stylePrice, takeBeer } from "./barBeer.js";
import { isReady, liveMatch, matchGain, matchToCollect, nextMatch, prepPrice } from "./barMatch.js";
import { ANSWER_HOURS, GUARD, GUARD_DAYS, SLOW_HOURS, SLOW_PCT, TROUBLE, draw, firstTrouble, guardPrice, nextTrouble, pickTrouble } from "./barTrouble.js";

export const MAX_LEVEL = 5;
export const CAP_HOURS = 8;
export const HOURS_PER_STAFF = 2;
export const CROWD_BONUS = 0.05;
export const GAMES_ROOM = { level: 6, price: 800 };
export const MENU_POINT = 0.5; // la carte des boissons : 2 points (checké, noté, ajouté par moi ou suggestion acceptée) rapportent 1 Fizz par heure. `bar.menu` = le nombre de points, lu sur le serveur.
export const STAFF_BONUS = 0.2;
export const NAME_MAX = 18;
const HOUR = 3600 * 1000;

// `hours` : le prix d'un niveau = ce que ce niveau rapporte en `hours` heures. Plus on avance, plus c'est long à rembourser.
export const OBJECTS = [
  { id: "counter", name: "Comptoir", base: 3, hours: 2 },
  { id: "stools", name: "Tabourets", base: 4, hours: 3 },
  { id: "shelf", name: "Étagère à boissons", base: 6, hours: 5 },
  { id: "tap", name: "Pompe", base: 8, hours: 8 },
  { id: "coffee", name: "Machine à café", base: 10, hours: 12 },
  { id: "tables", name: "Tables", base: 14, hours: 18 },
  { id: "darts", name: "Fléchettes", base: 18, hours: 27, game: true },
  { id: "jukebox", name: "Juke-box", base: 24, hours: 40 },
  { id: "kicker", name: "Kicker", base: 16, hours: 22, room: "games", game: true },
  { id: "pinball", name: "Flipper", base: 21, hours: 30, room: "games", game: true },
  { id: "pool", name: "Billard", base: 28, hours: 42, room: "games", game: true },
  { id: "arcade", name: "Borne d'arcade", base: 36, hours: 56, room: "games", game: true },
  { id: "decktables", name: "Tables de jardin", base: 11, hours: 15, room: "terrace" },
  { id: "parasols", name: "Parasols", base: 15, hours: 22, room: "terrace" },
  { id: "lights", name: "Guirlande lumineuse", base: 20, hours: 31, room: "terrace" },
  { id: "brazier", name: "Brasero", base: 27, hours: 43, room: "terrace" },
  { id: "stove", name: "Fourneau", base: 18, hours: 25, room: "kitchen" },
  { id: "fryer", name: "Friteuse", base: 24, hours: 35, room: "kitchen" },
  { id: "oven", name: "Four à pizza", base: 32, hours: 47, room: "kitchen" },
  { id: "fridge", name: "Frigo", base: 40, hours: 62, room: "kitchen" },
];
// Le personnel, dans l'ordre d'embauche. Le premier est là dès l'ouverture. `level` : le niveau du bar qu'il faut atteindre ; `wage` : son salaire par heure.
export const STAFF = [
  { role: "Barman", level: 1, price: 0, wage: 1 },
  { role: "Barmaid", level: 4, price: 200, wage: 3 },
  { role: "Serveur", level: 8, price: 1500, wage: 12 },
];
// Le personnel d'une pièce (une personne par pièce, à engager une fois la pièce ouverte). Rangé dans `bar.crew` : { terrace: "prénom", kitchen: "prénom" }.
export const ROOM_STAFF = {
  terrace: { role: "Serveuse", level: 9, price: 2000, wage: 15 },
  kitchen: { role: "Cuisinier", level: 10, price: 3000, wage: 20 },
};
export const FIZZ_ROOMS = { terrace: { name: "Terrasse" }, kitchen: { name: "Cuisine" } }; // leur prix, payé par la société : src/data/fizzAmounts.js (réglé dans la Gestion)
export const hasRoom = (bar, room) => bar.rooms.includes(room);
export const openRoom = (bar, room, price) => (FIZZ_ROOMS[room] && !hasRoom(bar, room) && !bar.gone && bar.cash >= price ? { ...bar, rooms: [...bar.rooms, room], cash: bar.cash - price } : bar);
export const cleanName = (text) => String(text || "").replace(/\s+/g, " ").trim().slice(0, NAME_MAX);
export const OBJECT = Object.fromEntries(OBJECTS.map((o) => [o.id, o]));

export function newBar(now) {
  return { v: 2, name: "", staff: [""], crew: {}, menu: 0, rooms: [], games: false, service: newService(), darts: newDarts(), pool: newDarts(), pinball: newDarts(), days: [], cash: 0, levels: { counter: 1 }, pending: 0, from: now, last: now, born: now, gone: false, walls: null, city: newCity(), ...NO_EFFECTS };
}

export const levelOf = (bar, id) => bar.levels[id] || 0;
// Le monde amené par les jeux installés : il fait vendre plus dans la pièce Bar (pas aux jeux eux-mêmes).
export const crowdFactor = (bar) => 1 + CROWD_BONUS * OBJECTS.filter((o) => o.game && levelOf(bar, o.id) > 0).length;
export const objectFactor = (bar, id) => (OBJECT[id].room || OBJECT[id].game ? 1 : crowdFactor(bar));
// Ventes des objets par heure, sans le personnel ; puis avec lui ; puis salaires retirés (ce qui entre vraiment en caisse).
export const objectSales = (bar) => OBJECTS.reduce((sum, o) => sum + o.base * levelOf(bar, o.id) * objectFactor(bar, o.id), 0);
export const hiredCount = (bar) => Math.max(0, bar.staff.length - 1) + Object.keys(bar.crew).length; // les personnes engagées, sans le premier barman
export const staffFactor = (bar) => 1 + STAFF_BONUS * hiredCount(bar);
export const wagesPerHour = (bar) => bar.staff.reduce((sum, _, i) => sum + STAFF[i].wage, 0) + Object.keys(bar.crew).reduce((sum, r) => sum + ROOM_STAFF[r].wage, 0);
// La carte des boissons aide le bar, elle ne le remplace pas : elle rapporte au plus autant que ses ventes.
export const menuGain = (bar) => Math.min(Math.floor(MENU_POINT * bar.menu), Math.round(objectSales(bar) * staffFactor(bar)));
export const CLASSIC_RENT = 1; // le premier bar paie aussi un loyer, « pour le principe » (Mehdi, 2027-01-01, 20:17) ; ses murs s'achètent plus tard, jamais au départ (20:34)
export const costsPerHour = (bar) => (bar.gone ? 0 : wagesPerHour(bar) + (bar.walls ? 0 : CLASSIC_RENT));
export const ratePerHour = (bar) => Math.round(objectSales(bar) * staffFactor(bar)) + menuGain(bar) - costsPerHour(bar);
// Ce que rapporte et coûte une personne par heure (le premier barman ne fait que tenir le bar : aucune vente en plus).
export const staffSales = (bar, i) => (i === 0 ? 0 : Math.round(objectSales(bar) * STAFF_BONUS));
export const upgradesDone = (bar) => OBJECTS.reduce((sum, o) => sum + levelOf(bar, o.id), 0);
export const barLevel = (bar) => 1 + Math.floor((upgradesDone(bar) - 1) / 3);
// Tout est au maximum dans les pièces ouvertes (il reste peut-être une pièce à ouvrir).
export const isMaxed = (bar) => OBJECTS.every((o) => levelOf(bar, o.id) >= MAX_LEVEL || (o.room === "games" ? !bar.games : o.room && !bar.rooms.includes(o.room)));
export const isComplete = (bar) => OBJECTS.every((o) => levelOf(bar, o.id) >= MAX_LEVEL);
export const priceOf = (bar, id) => (levelOf(bar, id) >= MAX_LEVEL ? null : OBJECT[id].base * (levelOf(bar, id) + 1) * OBJECT[id].hours);
// Dans une pièce ouverte, tout s'installe dans l'ordre qu'on veut (demande de Mehdi, 2027-01-01 : « Le jeu impose ce qu'on va ajouter »).
export const isAvailable = (bar, id) => {
  const room = OBJECT[id].room;
  return !room || (room === "games" ? bar.games : hasRoom(bar, room));
};
export const gamesReady = (bar) => !bar.games && barLevel(bar) >= GAMES_ROOM.level;
export function openGames(bar) {
  return gamesReady(bar) && bar.cash >= GAMES_ROOM.price ? { ...bar, games: true, cash: bar.cash - GAMES_ROOM.price } : bar;
}
export const canBuy = (bar, id) => isAvailable(bar, id) && priceOf(bar, id) !== null && bar.cash >= priceOf(bar, id);

// Ajoute à la caisse ce qui a été gagné depuis le dernier calcul. Une horloge reculée ne retire rien.
export const capHours = (bar) => CAP_HOURS + HOURS_PER_STAFF * hiredCount(bar) + (bar.longer || 0);
// Les ventes de tout le groupe en une heure, sans retirer les salaires et le loyer : ce que vaut un service bien joué (barService.js).
export const groupSales = (bar) => ratePerHour(bar) + costsPerHour(bar) + citySales(bar.city);
// Le service est fini : ses Fizz vont à la société, ses étoiles et sa série se gardent.
export const serviceShare = (bar, now) => paidShare(servicesToday(bar.service, now));
export function endService(bar, g, now) {
  const got = payOf(g.points, g.night, groupSales(bar), serviceShare(bar, now));
  return { ...bar, cash: bar.cash + got, service: addService(bar.service, g, now) };
}
// Les jeux du bar contre mes clients (`game` : "darts" = Dart Fever, "pool" = The Pool Game, "pinball" = The Pinball Game) : battre un client rapporte une fois par jour et par jeu (darts.js).
export const clientsWon = (bar, game, now) => wonToday(bar[game], dayKey(now));
export const clientPrize = (bar, client) => prizeOf(client, groupSales(bar));
export function winClient(bar, game, client, now) {
  const won = clientsWon(bar, game, now);
  return won.includes(client) ? bar : { ...bar, cash: bar.cash + clientPrize(bar, client), [game]: { day: dayKey(now), won: [...won, client] } };
}
function settle(bar, now) {
  const end = Math.min(now, bar.from + capHours(bar) * HOUR);
  const gained = Math.max(0, end - bar.last);
  const more = (Math.round(objectSales(bar) * staffFactor(bar)) * ((BOOST_PCT / 100) * boostedMs(bar.boost, bar.last, end) - (SLOW_PCT / 100) * boostedMs(bar.slow, bar.last, end))) / HOUR; // la décision du jour, un imprévu pas payé
  return { ...bar, pending: Math.max(0, bar.pending + (ratePerHour(bar) * gained) / HOUR + more), last: Math.max(bar.last, end) };
}
export const pendingAt = (bar, now) => Math.floor(settle(bar, now).pending);
export const isFull = (bar, now) => now >= bar.from + capHours(bar) * HOUR;

export function collect(bar, now) {
  const s = settle(bar, now);
  const got = Math.floor(s.pending);
  if (got < 1) return bar;
  return { ...s, cash: s.cash + got, pending: 0, from: now, last: now, longer: 0 };
}
export function buy(bar, id, now) {
  if (!canBuy(bar, id)) return bar;
  const s = settle(bar, now); // ce qui est déjà gagné l'est à l'ancien tarif
  return { ...s, cash: s.cash - priceOf(bar, id), levels: { ...s.levels, [id]: levelOf(bar, id) + 1 } };
}

// La prochaine personne à engager (null si l'équipe est complète) ; `ready` : le bar a le niveau qu'il faut.
export function nextHire(bar) {
  const i = bar.staff.length;
  return !bar.gone && i < STAFF.length ? { ...STAFF[i], index: i, ready: barLevel(bar) >= STAFF[i].level } : null;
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
// Un prénom se donne une fois, à l'engagement, puis ne change plus (Mehdi, 2027-01-02, 00:43).
export const renameCrew = (bar, room, name) => bar.crew[room] ? bar : ({ ...bar, crew: { ...bar.crew, [room]: cleanName(name) } });
export const renameBar = (bar, name) => ({ ...bar, name: cleanName(name) });
export const renameStaff = (bar, i, name) => ({ ...bar, staff: bar.staff.map((n, k) => (k === i && !n ? cleanName(name) : n)) });

// ---- Les événements BibaCal (idée de Mehdi, 2026-12-31, 17:55 et 17:58) ----
// Privé : « On Fire ! » suffit, ventes × 2 (l'hôte me connaît, Mehdi, 2027-01-01, 21:06). Public : « On Fire ! » ET le check du Lieu pendant l'événement, ventes × 3 ;
// sans check, ou sans Lieu à checker, rien : répondre « On Fire ! » sans y aller ne doit rien rapporter. Le gain se touche À LA FIN de l'événement, en plus de la caisse (jamais perdu si elle est pleine).
// Un seul événement par jour, le meilleur. Liste lue par data/barLifeEvents.js : { id, isPublic, title, day, from, to, endsAt, hasVenue, checked }.
export const EVENT_FACTOR = { public: 3, private: 2 };
export const eventFull = (ev) => !ev.isPublic || (ev.hasVenue && ev.checked);
export const eventMax = (ev) => (ev.isPublic ? EVENT_FACTOR.public : EVENT_FACTOR.private);
export const eventFactor = (ev) => (eventFull(ev) ? eventMax(ev) : 1);
export const eventBonus = (bar, ev) => Math.round(((objectSales(bar) * staffFactor(bar) + citySales(bar.city)) * (eventFactor(ev) - 1) * Math.max(0, ev.to - ev.from)) / HOUR);
const best = (bar, list) => list.reduce((a, ev) => (!a || eventBonus(bar, ev) > eventBonus(bar, a) ? ev : a), null);
export const currentEvent = (bar, events, now) => best(bar, events.filter((ev) => (!ev.isPublic || ev.hasVenue) && !bar.days.includes(ev.day) && ev.from <= now && now < ev.to));
// Le plus ancien jour dont tous les événements sont finis et pas encore encaissé. Un jour sans gain est passé.
export function eventToCollect(bar, events, now) {
  const day = [...new Set(events.map((ev) => ev.day))].sort().find((d) => !bar.days.includes(d) && events.every((ev) => ev.day !== d || ev.endsAt <= now) && events.some((ev) => ev.day === d && eventFull(ev)));
  return day ? best(bar, events.filter((ev) => ev.day === day)) : null;
}
export function collectEvent(bar, ev) {
  if (bar.days.includes(ev.day) || !eventFull(ev)) return bar;
  return { ...bar, cash: bar.cash + eventBonus(bar, ev), days: [...bar.days, ev.day].slice(-30) };
}

// ---- Le groupe : le bar classique et les bars à thème de BibaCity (barCity.js). L'argent est commun. ----
// Les événements comptent pour tout le groupe, dans la caisse principale (`bar.pending`) ; d'où le `settle` avant chaque changement dans un bar à thème.
export const CLASSIC_DISTRICT = "old";
const ROOM_WORTH = { terrace: 2000, kitchen: 4000 }; // ce que valent à la revente les pièces ouvertes
const setCityBar = (bar, id, next) => ({ ...bar, city: { ...bar.city, bars: bar.city.bars.map((b) => (b.id === id ? next : b)) } });
export const cityBar = (bar, id) => bar.city.bars.find((b) => b.id === id) || null;
export const barCount = (bar) => bar.city.bars.length + (bar.gone ? 0 : 1);
export const tenantOf = (bar, district) => (!bar.gone && district === CLASSIC_DISTRICT ? "classic" : bar.city.bars.find((b) => b.district === district) || null);
// Le nom de la société ; « Group » s'ajoute tout seul au troisième bar et reste acquis (idée de Mehdi, 2027-01-01, 17:55). Le bar à trois ne compte pas.
export const companyName = (city, fallback) => `${city.group || fallback}${city.big ? " Group" : ""}`;
// Les ouvertures : `city.opened` = celles déjà faites dans la partie. Le serveur compte celles qui sont payées : s'il en a une de plus, elle est à utiliser sans repayer (app fermée au mauvais moment).
export const nextOpening = (bar) => Math.min(4, barCount(bar) + 1);
export function foundCompany(bar, name, cash, now) {
  const b = renameGroup(newBar(now), name);
  return { ...b, menu: bar.menu, cash, city: { ...b.city, opened: 1, net: bar.city.net, tips: bar.city.tips } };
}
export const isFounded = (bar) => bar.city.opened > 0;
// Les dividendes : le serveur tient le total sorti de la société, la partie retient ce qui est déjà déduit.
export function applyDividends(bar, total) {
  const more = Number.isInteger(total) ? total - bar.city.dividends : 0;
  return more < 1 ? bar : { ...bar, cash: Math.max(0, bar.cash - more), city: { ...bar.city, dividends: total } };
}
export const renameGroup = (bar, name) => ({ ...bar, city: { ...bar.city, group: cleanName(name).replace(/\s+group$/i, "") } });
export const renameCityBar = (bar, id, name) => setCityBar(bar, id, { ...cityBar(bar, id), name: cleanName(name) });
export const groupProgress = (bar) => upgradesDone(bar) + 100 * bar.city.sold.length + bar.city.bars.reduce((n, b) => n + 10 + Object.values(b.levels).reduce((m, l) => m + l, 0), 0);

export const districtOpen = (bar, district) => !DISTRICT[district].group || bar.city.big; // le Stade attend le « Group »
// `buy` : acheter les murs en même temps.
export const openCost = (bar, theme, district, buy) => openPrice(theme, bar.city.bars.length) + (buy ? wallsPrice(district) : 0);
export function openCityBar(bar, theme, district, now, buy = false) {
  if (!THEME[theme] || !DISTRICT[district] || tenantOf(bar, district) || !districtOpen(bar, district) || bar.cash < openCost(bar, theme, district, buy)) return bar;
  const s = settle(bar, now);
  const paid = openPrice(theme, bar.city.bars.length);
  return { ...s, cash: s.cash - openCost(bar, theme, district, buy), city: { ...s.city, opened: s.city.opened + 1, big: s.city.big || barCount(s) + 1 >= GROUP_BARS, bars: [...s.city.bars, { ...openedBar(`${district}-${now}`, theme, district, now, paid), walls: buy ? { paid: wallsPrice(district), at: now } : null }] } };
}
// Louer d'abord, acheter les murs plus tard.
const placeOf = (bar, id) => (id === "classic" ? (bar.gone ? null : bar) : cityBar(bar, id));
export const wallsPriceOf = (bar, id) => (id === "classic" ? CLASSIC_RENT * WALLS_HOURS : wallsPrice(cityBar(bar, id).district));
export const canBuyWalls = (bar, id) => !!placeOf(bar, id) && !placeOf(bar, id).walls && bar.cash >= wallsPriceOf(bar, id);
export function buyWalls(bar, id, now) {
  if (!canBuyWalls(bar, id)) return bar;
  const s = settle(bar, now);
  const price = wallsPriceOf(bar, id);
  if (id === "classic") return { ...s, cash: s.cash - price, walls: { paid: price, at: now } };
  return setCityBar({ ...s, cash: s.cash - price }, id, { ...settleBar(cityBar(s, id), now), walls: { paid: price, at: now } }); // le loyer déjà dû reste compté
}
// Installe un objet à la place choisie, ou l'améliore s'il est déjà là.
export function buyCityItem(bar, barId, item, slot, now) {
  const b = cityBar(bar, barId);
  const o = CITY_OBJECT[item];
  if (!b || !o || (o.theme && o.theme !== b.theme) || o.not === b.theme) return bar;
  const isNew = cityLevel(b, item) === 0;
  const price = itemPrice(b, item);
  if (price === null || bar.cash < price || (isNew && b.slots[slot] !== null)) return bar;
  const t = settleBar(b, now);
  const s = settle(bar, now);
  return setCityBar({ ...s, cash: s.cash - price }, barId, { ...t, slots: isNew ? t.slots.map((x, i) => (i === slot ? item : x)) : t.slots, levels: { ...t.levels, [item]: cityLevel(t, item) + 1 } });
}
export function sellCityItem(bar, barId, item, now) {
  const b = cityBar(bar, barId);
  if (!b || cityLevel(b, item) === 0) return bar;
  const t = settleBar(b, now);
  const s = settle(bar, now);
  const levels = { ...t.levels };
  delete levels[item];
  return setCityBar({ ...s, cash: s.cash + itemRefund(b, item) }, barId, { ...t, slots: t.slots.map((x) => (x === item ? null : x)), levels });
}
// Le personnel d'un bar à thème : un poste libre, de l'argent, et une personne qui rapporte plus qu'elle ne coûte.
export const canHireCity = (b, role) => !!CREW[role] && b.crew[role] === undefined && hiredIn(b).length < POSTS && crewSales(b, role) > CREW[role].wage;
export function hireCity(bar, barId, role, now) {
  const b = cityBar(bar, barId);
  if (!b || !canHireCity(b, role) || bar.cash < CREW[role].price) return bar;
  const t = settleBar(b, now);
  const s = settle(bar, now);
  return setCityBar({ ...s, cash: s.cash - CREW[role].price }, barId, { ...t, crew: { ...t.crew, [role]: "" }, last: Math.max(t.last, now) }); // les heures déjà perdues ne reviennent pas
}
export function dismissCity(bar, barId, role, now) {
  const b = cityBar(bar, barId);
  if (!b || b.crew[role] === undefined) return bar;
  const t = settleBar(b, now);
  const crew = { ...t.crew };
  delete crew[role];
  return setCityBar(settle(bar, now), barId, { ...t, crew });
}
export const renameCityCrew = (bar, barId, role, name) => cityBar(bar, barId).crew[role] ? bar : setCityBar(bar, barId, { ...cityBar(bar, barId), crew: { ...cityBar(bar, barId).crew, [role]: cleanName(name) } });
export function collectCityBar(bar, barId, now) {
  const t = settleBar(cityBar(bar, barId), now);
  const got = Math.floor(t.pending);
  return got < 1 ? bar : setCityBar({ ...bar, cash: bar.cash + got }, barId, { ...t, pending: 0, from: now, last: now, longer: 0 });
}
// Un bar qui perd de l'argent : ses pertes se paient avec l'argent commun, au plus tard au prochain passage. Jamais sous 0. Sa caisse tourne au plus cityCap heures : une longue absence ne ruine personne.
export function payLosses(bar, now) {
  return bar.city.bars.reduce((acc, b) => {
    const t = settleBar(b, now);
    const lost = Math.ceil(-t.pending);
    if (lost < 1) return acc;
    const paid = { ...acc, cash: Math.max(0, acc.cash - lost) };
    return logged(setCityBar(paid, b.id, { ...t, pending: 0, from: now, last: now, longer: 0 }), b.id, "Charges pas couvertes", "loss", acc.cash - paid.cash, now);
  }, bar);
}
export const collectAll = (bar, now) => collectBeer(bar.city.bars.reduce((acc, b) => collectCityBar(acc, b.id, now), collect(payLosses(bar, now), now)), now);
// Le bar classique est l'historique du joueur, et il ne se rachète pas : il vaut 72 heures de ce qu'il rapporte (au moins ce qu'on y a mis), plus 10 %, plus 2 % par jour d'ancienneté (jusqu'à + 50 %).
// Les points de la carte des boissons ne comptent pas : ils restent au joueur.
const CLASSIC_HOURS = 72;
export const classicSpent = (bar) =>
  OBJECTS.reduce((n, o) => n + (o.base * o.hours * levelOf(bar, o.id) * (levelOf(bar, o.id) + 1)) / 2, 0) +
  bar.staff.reduce((n, _, i) => n + STAFF[i].price, 0) +
  Object.keys(bar.crew).reduce((n, r) => n + ROOM_STAFF[r].price, 0) +
  (bar.games ? GAMES_ROOM.price : 0) +
  bar.rooms.reduce((n, r) => n + (ROOM_WORTH[r] || 0), 0);
export const classicWorth = (bar, now) => Math.round((Math.max(classicSpent(bar), CLASSIC_HOURS * (ratePerHour(bar) - menuGain(bar) - (bar.walls ? CLASSIC_RENT : 0))) * (1 + (bar.renown || 0) / 100) * Math.min(1.5, 1.1 + 0.02 * daysOpen(bar.born, now))) / 10) * 10 + wallsWorth(bar, now);
export const worthOf = (bar, id, now) => (id === "classic" ? classicWorth(bar, now) : barWorth(cityBar(bar, id), now));
// On garde toujours au moins un bar. La caisse du bar vendu est encaissée au passage.
export const canSellBar = (bar, id, now) => barCount(bar) > 1 && (id === "classic" ? !bar.gone && daysToSell(bar.born, now) === 0 : !!cityBar(bar, id) && daysToSell(cityBar(bar, id).opened, now) === 0);
export function sellBar(bar, id, now) {
  if (!canSellBar(bar, id, now)) return bar;
  const price = worthOf(bar, id, now);
  const s = { ...(id === "classic" ? collect(payLosses(bar, now), now) : settle(collectCityBar(payLosses(bar, now), id, now), now)) };
  const b = id === "classic" ? { name: s.name, theme: null, opened: s.born } : cityBar(s, id);
  const { trouble } = s.city;
  if (trouble.issue && trouble.issue.barId === id) s.city = { ...s.city, trouble: { ...trouble, issue: null } };
  const sold = [...s.city.sold, { name: b.name, theme: b.theme, opened: b.opened, at: now, price }].slice(-20);
  if (id === "classic") return { ...s, cash: s.cash + price, gone: true, walls: null, levels: {}, staff: [], crew: {}, games: false, ...NO_EFFECTS, city: { ...s.city, sold } };
  return { ...s, cash: s.cash + price, city: { ...s.city, sold, bars: s.city.bars.filter((x) => x.id !== id) } };
}

// Les comptes avec le bar commun (data/lake.js) : le serveur tient un seul nombre, tout ce que j'y ai reçu moins tout ce que j'y ai mis ; la partie retient ce qui est déjà passé dans mon argent.
// Un retrait plus grand que mon argent se fait en plusieurs fois. Rien ne se compte deux fois, même si l'app se ferme au mauvais moment.
export function applyNet(bar, net) {
  if (!Number.isFinite(net)) return bar;
  const delta = Math.max(-Math.floor(bar.cash), Math.round(net - bar.city.net));
  return delta === 0 ? bar : { ...bar, cash: bar.cash + delta, city: { ...bar.city, net: bar.city.net + delta } };
}

// Les pourboires des Bibax qui visitent ma ville : le serveur tient leur nombre total, la partie retient combien sont déjà encaissés. Chacun vaut une heure de gain du groupe.
export const tipWorth = (bar) => Math.max(5, barIds(bar).reduce((n, id) => n + hourlyOf(bar, id), 0));
export function applyTips(bar, total) {
  const more = Number.isInteger(total) ? total - bar.city.tips : 0;
  return more < 1 ? bar : { ...bar, cash: bar.cash + more * tipWorth(bar), city: { ...bar.city, tips: total } };
}

// ---- Les matchs du Stade (barMatch.js) ----
export const stadiumBar = (bar) => bar.city.bars.find((b) => b.district === "stadium") || null;
// Prépare un match à venir : payé d'avance, une fois.
export function prepareMatch(bar, now) {
  const b = stadiumBar(bar);
  const m = nextMatch(now);
  if (!b || !m || isReady(b, m) || bar.cash < prepPrice(barSales(b))) return bar;
  return setCityBar({ ...bar, cash: bar.cash - prepPrice(barSales(b)) }, b.id, { ...b, prep: [...b.prep, m.key].slice(-6) });
}
export function collectMatch(bar, now) {
  const b = stadiumBar(bar);
  const m = b && matchToCollect(b, now);
  return m ? setCityBar({ ...bar, cash: bar.cash + matchGain(b, m, barSales(b)) }, b.id, { ...b, match: m.key }) : bar;
}

// Mon club au Stade (null : FC BibaCity). Pas pendant un match, ni avant d'avoir encaissé le dernier.
export const canChangeClub = (bar, now) => { const b = stadiumBar(bar); return !!b && !matchToCollect(b, now) && !liveMatch(now); };
export const chooseClub = (bar, name, now) => (canChangeClub(bar, now) ? { ...bar, city: { ...bar.city, club: name ? { name, since: now } : null } } : bar);

// ---- Ta propre bière (barBeer.js) ----
// Les bars où elle se vend, avec leurs ventes sans la carte des boissons.
export const beerBars = (bar) => [
  ...(bar.gone ? [] : [{ id: "classic", sales: Math.round(objectSales(bar) * staffFactor(bar)), people: peopleOf(CLASSIC_DISTRICT) }]),
  ...bar.city.bars.map((b) => ({ id: b.id, sales: barSales(b), people: peopleOf(b.district) })),
];
const peopleOf = (district) => [DISTRICT[district].people, DISTRICT[district].also];
const setBeer = (bar, beer) => ({ ...bar, city: { ...bar.city, beer } });
// Le premier style crée la marque (`look` : nom, forme et dessin de l'étiquette) ; les suivants gardent son nom et son dessin. `style` = { id, pack, bg, fg }.
export function addBeerStyle(bar, style, look) {
  const { beer } = bar.city;
  const price = stylePrice(beer);
  if (!bar.city.big || !STYLE[style.id] || !PACKS[style.pack] || styleOf(beer, style.id) || bar.cash < price || (!beer && !cleanName(look.name))) return bar;
  const made = { ...style, made: 0, batches: [] };
  return setBeer({ ...bar, cash: bar.cash - price }, beer ? { ...beer, styles: [...beer.styles, made] } : { name: cleanName(look.name), shape: look.shape, icon: look.icon, styles: [made] });
}
// L'étiquette se redessine gratuitement ; le nom, le style et la canette ou la bouteille ne changent plus.
export const redrawBeer = (bar, id, { shape, icon, bg, fg }) => setBeer(bar, { ...bar.city.beer, shape, icon, styles: bar.city.beer.styles.map((s) => (s.id === id ? { ...s, bg, fg } : s)) });
export function brewBeer(bar, id, days, now) {
  const { beer } = bar.city;
  const s = styleOf(beer, id);
  if (!s || !BATCHES[days] || !canBrew(beer, s, now)) return bar;
  const bars = beerBars(bar);
  const price = batchPrice(bars, days);
  if (bar.cash < price) return bar;
  const batch = newBatch(s, beerSales(beer, id, s.pack, bars), days, price, now);
  return setBeer({ ...bar, cash: bar.cash - price }, { ...beer, styles: beer.styles.map((x) => (x.id === id ? { ...x, made: x.made + 1, batches: [...x.batches, batch] } : x)) });
}
export function collectBeer(bar, now) {
  const { got, beer } = takeBeer(bar.city.beer, now);
  return got < 1 ? bar : setBeer({ ...bar, cash: bar.cash + got }, beer);
}

// ---- La décision du jour (barDaily.js) ----
const dailyBars = (bar) => [...(bar.gone ? [] : [{ id: "classic", people: DISTRICT[CLASSIC_DISTRICT].people, theme: null }]), ...bar.city.bars.map((b) => ({ id: b.id, people: DISTRICT[b.district].people, theme: b.theme }))];
// La décision qui m'attend, ou null si elle est déjà prise aujourd'hui.
export const dailyOf = (bar, now) => (bar.city.day === dayKey(now) ? null : situationOf(dailyBars(bar), now));
// Une heure de gain d'un bar, pour les montants des décisions et des imprévus (sans la carte).
export const hourlyOf = (bar, barId) => (barId === "classic" ? Math.max(0, ratePerHour(bar) - menuGain(bar)) : barHourly(cityBar(bar, barId)));
export const dailyCash = (bar, barId) => CASH_HOURS * hourlyOf(bar, barId);
export const betOf = (bar, barId) => ({ win: BET.win * hourlyOf(bar, barId), lose: BET.lose * hourlyOf(bar, barId) });
// Applique le choix ("a" ou "b") ; un seul par jour.
export function decide(bar, choice, now) {
  const d = dailyOf(bar, now);
  if (!d || (choice !== "a" && choice !== "b")) return bar;
  const kind = d[choice][1];
  const classic = d.barId === "classic";
  const s0 = settle(bar, now);
  const s = { ...s0, city: { ...s0.city, day: dayKey(now) } };
  if (kind === "cash") return { ...s, cash: s.cash + dailyCash(bar, d.barId) };
  if (kind === "bet") {
    const won = draw(bar.born, `bet${dayKey(now)}`) < BET.chance;
    const { win, lose } = betOf(bar, d.barId);
    const cash = won ? s.cash + win : Math.max(0, s.cash - lose);
    return logged({ ...s, cash }, d.barId, d[choice][won ? 2 : 3], won ? "win" : "loss", Math.abs(cash - s.cash), now);
  }
  const b = classic ? s : settleBar(cityBar(s, d.barId), now);
  const full = classic ? isFull(s, now) : barFull(b, now);
  // Une caisse déjà pleine repart : les heures en plus commencent maintenant, celles qui sont perdues le restent.
  const hours = classic ? capHours({ ...s, longer: 0 }) : cityCap({ ...b, longer: 0 });
  const next = kind === "boost" ? { ...b, boost: { from: now, to: now + BOOST_HOURS * HOUR } } : kind === "renown" ? { ...b, renown: Math.min(RENOWN_MAX, (b.renown || 0) + RENOWN_PCT) } : { ...b, longer: LONGER_HOURS, ...(full ? { from: now - hours * HOUR, last: now } : {}) };
  return classic ? next : setCityBar(s, d.barId, next);
}

// ---- Les imprévus (barTrouble.js) ----
const setTrouble = (bar, patch) => ({ ...bar, city: { ...bar.city, trouble: { ...bar.city.trouble, ...patch } } });
const LOG_MAX = 5;
function logged(bar, barId, text, out, n, now) {
  const b = barId === "classic" ? bar : cityBar(bar, barId);
  const name = b.name || (barId === "classic" ? "" : THEME[b.theme].name);
  return setTrouble(bar, { log: [...bar.city.trouble.log, { at: now, bar: name, text, out, n: Math.round(n) }].slice(-LOG_MAX) });
}
export const guardOn = (bar, id, now) => (bar.city.trouble.guards[id] || 0) > now;
const barIds = (bar) => [...(bar.gone ? [] : ["classic"]), ...bar.city.bars.map((b) => b.id)];
export const priceOfGuard = (bar) => guardPrice(barIds(bar).reduce((n, id) => n + hourlyOf(bar, id), 0) / barCount(bar), barCount(bar));
export function buyGuard(bar, id, now) {
  const price = priceOfGuard(bar);
  if (!GUARD[id] || guardOn(bar, id, now) || bar.cash < price) return bar;
  return { ...setTrouble(bar, { guards: { ...bar.city.trouble.guards, [id]: now + GUARD_DAYS * 24 * HOUR } }), cash: bar.cash - price };
}
// À appeler quand le jeu est ouvert : fait arriver l'imprévu suivant si c'est l'heure, et règle celui qui est resté sans réponse. Ne change rien la plupart du temps.
export function checkTrouble(bar, now) {
  const t = bar.city.trouble;
  if (t.issue) return now >= t.issue.at + ANSWER_HOURS * HOUR ? answerTrouble(bar, "skip", now) : bar;
  if (t.next === 0) return setTrouble(bar, { next: firstTrouble(bar.born, now, barCount(bar)) });
  if (now < t.next) return bar;
  const what = pickTrouble(bar.born, t.n);
  const ids = barIds(bar);
  const barId = ids[Math.floor(draw(bar.born, `where${t.n}`) * ids.length)];
  const moved = setTrouble(bar, { n: t.n + 1, next: nextTrouble(bar.born, t.n + 1, barCount(bar), now) });
  if (what.guard && guardOn(bar, what.guard, now)) return logged(moved, barId, what.name, "shield", 0, now);
  return setTrouble(moved, { issue: { id: what.id, barId, at: now, cost: Math.max(1, Math.round(what.pay[1] * hourlyOf(bar, barId))) } });
}
export function answerTrouble(bar, choice, now) {
  const { issue } = bar.city.trouble;
  if (!issue || (choice === "pay" && bar.cash < issue.cost)) return bar;
  const done = setTrouble(settle(bar, now), { issue: null });
  const { name } = TROUBLE[issue.id];
  if (choice === "pay") return logged({ ...done, cash: done.cash - issue.cost }, issue.barId, name, "paid", issue.cost, now);
  const slow = { from: now, to: now + SLOW_HOURS * HOUR };
  const next = issue.barId === "classic" ? { ...done, slow } : setCityBar(done, issue.barId, { ...settleBar(cityBar(done, issue.barId), now), slow });
  return logged(next, issue.barId, name, "slow", 0, now);
}

// Les parties d'avant BibaCity n'ont pas de date d'ouverture : BarLife est né le 2026-12-31 vers 17 h.
const FIRST_DAY = Date.UTC(2026, 11, 31, 16);
// Relit une partie enregistrée ; null si elle est illisible.
export function readBar(raw, now) {
  if (!raw || typeof raw !== "object" || raw.v !== 2 || !raw.levels || // v 1 : les parties en Caps, d'avant la société
     !Number.isFinite(raw.cash) || !Number.isFinite(raw.from) || !Number.isFinite(raw.last) || !Number.isFinite(raw.pending)) return null;
  const levels = {};
  OBJECTS.forEach((o) => {
    const n = Math.floor(Number(raw.levels[o.id]) || 0);
    if (n > 0) levels[o.id] = Math.min(MAX_LEVEL, n);
  });
  const gone = raw.gone === true; // le bar classique a été vendu
  if (!levels.counter && !gone) return null;
  // Dates dans le futur (horloge avancée puis remise) : on repart de maintenant, sans rien perdre d'autre.
  const from = Math.min(raw.from, now);
  // Parties d'avant les noms (essai du 2026-12-31) : pas de nom, un barman.
  const staff = gone ? [] : Array.isArray(raw.staff) && raw.staff.length ? raw.staff.slice(0, STAFF.length).map(cleanName) : [""];
  const crew = {};
  Object.keys(ROOM_STAFF).forEach((r) => {
    if (raw.crew && typeof raw.crew[r] === "string") crew[r] = cleanName(raw.crew[r]);
  });
  return { v: 2, name: cleanName(raw.name), staff, crew, menu: Number.isInteger(raw.menu) && raw.menu > 0 ? raw.menu : 0, rooms: Array.isArray(raw.rooms) ? raw.rooms.filter((r) => FIZZ_ROOMS[r]) : [], games: raw.games === true, service: readService(raw.service), darts: readDarts(raw.darts), pool: readDarts(raw.pool), pinball: readDarts(raw.pinball), days: Array.isArray(raw.days) ? raw.days.filter((d) => typeof d === "string").slice(-30) : [], cash: Math.max(0, raw.cash), levels, pending: Math.max(0, raw.pending), from, last: Math.min(raw.last, now), born: Number.isFinite(raw.born) ? Math.min(raw.born, now) : Math.min(from, FIRST_DAY), gone, walls: gone ? null : readWalls(raw.walls, now), city: readCity(raw.city, now, cleanName), ...(gone ? NO_EFFECTS : readEffects(raw)) };
}
