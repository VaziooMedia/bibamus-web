// ============================================================
// BarLife, BibaCity (idées de Mehdi, 2027-01-01 ; règles dans docs/JEU-DU-BAR.md, « Stratégie, bars à thème et BibaCity »). ESSAI.
// Les bars à thème d'un groupe : calcul pur, comme barLife.js (qui s'en sert, et qui tient l'argent commun). Aucun affichage, aucune horloge lue ici.
//
// La même ville pour tous, mais chacun y joue de son côté. Un local par quartier. Chaque quartier a son public et son loyer.
// Un bar à thème a PLACES places : il faut choisir ses objets. Un objet rapporte base × niveau × (1 + bonus du thème + bonus du public) × accord entre le thème et le quartier.
// Un bar se revend selon ce qu'on y a investi et la qualité des choix (`barWorth`) : plus-value si les choix sont bons, perte sinon.
// ============================================================

import { BOOST_PCT, NO_EFFECTS, boostedMs, readEffects } from "./barDaily.js";
import { SLOW_PCT, newTrouble, readTrouble } from "./barTrouble.js";
import { readClub, readMatch } from "./barMatch.js";
import { readBeer } from "./barBeer.js";

export const PLACES = 6;
export const BOOST = 0.5; // un objet du thème, ou qui plaît au public du quartier : + 50 % chacun
export const CITY_CAP_HOURS = 8;
export const CITY_MAX_LEVEL = 5;
export const SELL_DAYS = 3; // un bar se vend après 3 jours d'ouverture
export const OBJECT_SELL = 0.5; // un objet se revend la moitié de ce qu'il a coûté
const HOUR = 3600 * 1000;
export const DAY = 24 * HOUR;

export const PUBLICS = { tourists: "touristes", families: "familles", students: "étudiants", travellers: "voyageurs", regulars: "habitués", colleagues: "after-work", seniors: "aînés", athletes: "sportifs", supporters: "supporters", teachers: "profs" };
export const publicName = (p) => PUBLICS[p].charAt(0).toUpperCase() + PUBLICS[p].slice(1); // seul dans une liste : majuscule (Mehdi, 2027-01-02, 01:38)
// `also` : la deuxième clientèle du quartier (idée de Mehdi, 2027-01-02, 01:17 : les plus vieux, les habitués, les sportifs d'après match…). Pour l'instant, seule la bière en tient compte.
export const DISTRICTS = [
  { id: "old", name: "Vieille Ville", people: "tourists", rent: 12, also: "regulars" }, // le bar classique y est d'office
  { id: "station", name: "Quartier de la Gare", people: "travellers", rent: 10, also: "colleagues" },
  { id: "market", name: "Place du Marché", people: "families", rent: 6, also: "seniors" },
  { id: "campus", name: "Campus", people: "students", rent: 9, also: "teachers" },
  { id: "stadium", name: "Le Stade", people: "supporters", rent: 20, also: "athletes", group: true }, // `group` : à partir du stade « Group » ; ses matchs : barMatch.js
];
// Le Lac : le bar commun à trois associés (data/lake.js). Calculé par le serveur ; ici, les mêmes nombres servent à l'affichage (script bibamus-sql-barlife-5-associes.sql : changer les deux ensemble).
export const LAKE = { id: "lake", name: "Le Lac", people: ["tourists", "families"], rent: 12, hours: 12, fits: { coffee: 2, beer: 3, wine: 3, spirits: 2 }, prices: { coffee: 7500, beer: 11000, wine: 16000, spirits: 21000 } };
export const DISTRICT = { ...Object.fromEntries(DISTRICTS.map((d) => [d.id, d])), lake: LAKE };
// `costs` : les frais par heure (énergie, stock), en plus du loyer : un thème mal placé perd de l'argent tant qu'il est mal équipé (demande de Mehdi, 2027-01-01). Les mêmes au Lac (`lake_costs`, script 6).
// `counter` : ce que le bar vend sans aucun objet ; `fits` : 3 idéal, 2 adapté, 1 peu adapté.
export const THEMES = [
  { id: "coffee", name: "Coffee bar", price: 1500, counter: 13, costs: 6, fits: { old: 2, station: 3, market: 2, campus: 3, stadium: 1 } },
  { id: "beer", name: "Bar à bières", price: 2200, counter: 17, costs: 8, fits: { old: 2, station: 2, market: 3, campus: 3, stadium: 3 } },
  { id: "wine", name: "Bar à vins", price: 3200, counter: 22, costs: 11, fits: { old: 3, station: 1, market: 2, campus: 1, stadium: 1 } },
  { id: "spirits", name: "Bar à alcools", price: 4200, counter: 26, costs: 13, fits: { old: 3, station: 3, market: 1, campus: 1, stadium: 2 } },
];
export const THEME = Object.fromEntries(THEMES.map((t) => [t.id, t]));
export const FIT = { 1: 0.7, 2: 1, 3: 1.4 };
export const CITY_OBJECTS = [
  { id: "espresso", name: "Machine à espresso", base: 9, hours: 9, theme: "coffee" },
  { id: "cakes", name: "Vitrine à gâteaux", base: 13, hours: 15, theme: "coffee" },
  { id: "roaster", name: "Torréfacteur", base: 20, hours: 34, theme: "coffee" },
  { id: "tasting", name: "Table de dégustation", base: 11, hours: 12, theme: "beer" },
  { id: "taps", name: "Mur de pompes", base: 16, hours: 20, theme: "beer" },
  { id: "tanks", name: "Cuves de brassage", base: 25, hours: 40, theme: "beer" },
  { id: "cheese", name: "Plateau de fromages", base: 13, hours: 15, theme: "wine" },
  { id: "barrels", name: "Tonneaux", base: 19, hours: 25, theme: "wine" },
  { id: "cellar", name: "Cave à vins", base: 30, hours: 48, theme: "wine" },
  { id: "shaker", name: "Station à cocktails", base: 15, hours: 17, theme: "spirits" },
  { id: "library", name: "Mur de bouteilles", base: 22, hours: 29, theme: "spirits" },
  { id: "still", name: "Alambic", base: 34, hours: 54, theme: "spirits" },
  { id: "foosball", name: "Kicker", base: 12, hours: 16, people: "students" },
  { id: "music", name: "Juke-box", base: 21, hours: 32, people: "students" },
  { id: "photos", name: "Photos anciennes", base: 11, hours: 14, people: "tourists" },
  { id: "piano", name: "Piano", base: 22, hours: 34, people: "tourists" },
  { id: "playroom", name: "Coin enfants", base: 13, hours: 18, people: "families", not: "spirits" },
  { id: "sofas", name: "Banquettes", base: 20, hours: 30, people: "families" },
  { id: "scarves", name: "Mur de maillots", base: 12, hours: 15, people: "supporters", solo: true }, // `solo` : pas au bar à trois, dont le serveur tient sa propre liste
  { id: "screen", name: "Écran géant", base: 22, hours: 33, people: "supporters", solo: true },
  { id: "mugs", name: "Casier à chopes", base: 12, hours: 15, people: "regulars", solo: true }, // à chaque habitué sa chope
  { id: "stovewood", name: "Poêle à bois", base: 20, hours: 30, people: "regulars", solo: true },
  { id: "boards", name: "Planches apéro", base: 13, hours: 17, people: "colleagues", solo: true },
  { id: "decks", name: "Platines", base: 22, hours: 33, people: "colleagues", solo: true },
  { id: "cards", name: "Table de cartes", base: 11, hours: 14, people: "seniors", solo: true },
  { id: "armchairs", name: "Fauteuils et journaux", base: 20, hours: 31, people: "seniors", solo: true },
  { id: "trophies", name: "Vitrine à trophées", base: 12, hours: 16, people: "athletes", solo: true },
  { id: "banquet", name: "Table de la 3e mi-temps", base: 21, hours: 32, people: "athletes", solo: true },
  { id: "quiz", name: "Tableau de quiz", base: 11, hours: 14, people: "teachers", solo: true },
  { id: "reading", name: "Coin lecture", base: 20, hours: 30, people: "teachers", solo: true },
  { id: "takeaway", name: "Vente à emporter", base: 12, hours: 15, people: "travellers" },
  { id: "chargers", name: "Bornes de recharge", base: 19, hours: 28, people: "travellers" },
];
export const CITY_OBJECT = Object.fromEntries(CITY_OBJECTS.map((o) => [o.id, o]));

// Chaque bar de plus coûte plus cher à ouvrir : le prix du thème, puis × 10, puis × 50 (`others` = les bars à thème déjà ouverts).
const OPENING = [1, 10, 50, 50];
export const openPrice = (theme, others) => THEME[theme].price * OPENING[Math.min(others, OPENING.length - 1)];
// Le personnel d'un bar à thème : POSTS postes pour 3 profils, il faut choisir. Salaire fixe par heure : on n'engage que si la personne rapporte plus qu'elle ne coûte ;
// si des objets sont revendus ensuite, elle peut ne plus être rentable (affiché), et on peut s'en séparer. Rangé dans `b.crew` : { specialist: "prénom", … }.
export const POSTS = 2;
export const CREW = {
  specialist: { price: 2000, wage: 12, theme: 0.3, other: 0, hours: 0 }, // vend mieux les objets du thème
  host: { price: 1500, wage: 10, theme: 0, other: 0.3, hours: 0 }, // vend mieux les autres objets
  manager: { price: 2500, wage: 9, theme: 0.1, other: 0.1, hours: 6 }, // un peu de tout, et la caisse tourne plus longtemps
};
export const CREW_IDS = Object.keys(CREW);
const SPECIALIST = { coffee: "Barista", beer: "Spécialiste bières", wine: "Spécialiste vins", spirits: "Mixologue" }; // des noms qui vont à tous les prénoms
export const roleName = (theme, id) => (id === "specialist" ? SPECIALIST[theme] : id === "host" ? "Responsable d'ambiance" : "Bras droit");
export const hiredIn = (b) => CREW_IDS.filter((id) => b.crew[id] !== undefined);
export const GROUP_BARS = 3; // à partir de ce nombre de bars, la société devient « … Group »
// `opened`, `dividends` : voir barLife.js (ce qui est déjà passé du serveur à la partie) ; `cheer` : l'écran « Group » a été vu.
export const newCity = () => ({ group: "", big: false, cheer: false, opened: 0, dividends: 0, bars: [], sold: [], day: "", net: 0, tips: 0, beer: null, club: null, trouble: newTrouble() });
export const openedBar = (id, theme, district, now, paid = THEME[theme].price) => ({ id, theme, district, name: "", paid, opened: now, slots: Array(PLACES).fill(null), levels: {}, crew: {}, walls: null, prep: [], match: "", pending: 0, from: now, last: now, ...NO_EFFECTS });

export const fitOf = (theme, district) => (district === "lake" ? LAKE.fits[theme] : THEME[theme].fits[district]);
export const boosts = (b, id) => ({ theme: CITY_OBJECT[id].theme === b.theme, people: [].concat(DISTRICT[b.district].people, DISTRICT[b.district].also || []).includes(CITY_OBJECT[id].people) });
export const cityLevel = (b, id) => b.levels[id] || 0;
// Ce que rapporte un objet de ce bar à un niveau donné, sans puis avec l'équipe.
const plainSales = (b, id, level) => {
  const x = boosts(b, id);
  return CITY_OBJECT[id].base * level * (1 + (x.theme ? BOOST : 0) + (x.people ? BOOST : 0)) * FIT[fitOf(b.theme, b.district)];
};
export const placed = (b) => b.slots.filter(Boolean);
const share = (b, role, id) => (CITY_OBJECT[id].theme ? CREW[role].theme : CREW[role].other);
export const itemSales = (b, id, level) => plainSales(b, id, level) * (1 + hiredIn(b).reduce((n, r) => n + share(b, r, id), 0));
const counterSales = (b) => THEME[b.theme].counter * FIT[fitOf(b.theme, b.district)];
const salesWithoutCrew = (b) => counterSales(b) + placed(b).reduce((n, id) => n + plainSales(b, id, cityLevel(b, id)), 0);
// Ce qu'une personne fait vendre en plus par heure (engagée ou pas encore).
export const crewSales = (b, role) => Math.round(placed(b).reduce((n, id) => n + plainSales(b, id, cityLevel(b, id)) * share(b, role, id), 0));
export const crewWages = (b) => hiredIn(b).reduce((n, r) => n + CREW[r].wage, 0);
export const barSales = (b) => Math.round(salesWithoutCrew(b) + hiredIn(b).reduce((n, r) => n + crewSales(b, r), 0));
export const barCharges = (b) => (b.walls ? 0 : DISTRICT[b.district].rent) + THEME[b.theme].costs; // loyer (sauf si les murs sont à moi) et frais
// Peut être négatif : un mauvais investissement coûte de l'argent.
export const barRate = (b) => barSales(b) - barCharges(b) - crewWages(b);
// Une heure de gain, pour les montants des décisions et des imprévus : au moins 20 % des ventes, pour un bar qui gagne peu ou perd de l'argent.
export const barHourly = (b) => Math.max(barRate(b), Math.round(barSales(b) * 0.2));
// Ce que rapporterait un bar de ce thème dans ce quartier le jour de l'ouverture, sans aucun objet.
export const startRate = (theme, district, buy = false) => barRate({ ...openedBar("", theme, district, 0), walls: buy ? { paid: 0, at: 0 } : null });
export const catalogue = (theme) => CITY_OBJECTS.filter((o) => (!o.theme || o.theme === theme) && o.not !== theme); // `not` : pas de coin enfants dans un bar à alcools
const COST = 6; // le niveau 5 coûte 25 fois le niveau 1 : élargir son bar, ou monter un objet, est un vrai choix
export const itemPrice = (b, id) => (cityLevel(b, id) >= CITY_MAX_LEVEL ? null : CITY_OBJECT[id].base * CITY_OBJECT[id].hours * COST * (cityLevel(b, id) + 1) ** 2);
export const itemSpent = (b, id) => { let n = 0; for (let l = 1; l <= cityLevel(b, id); l++) n += CITY_OBJECT[id].base * CITY_OBJECT[id].hours * COST * l * l; return n; };
export const itemRefund = (b, id) => Math.round(itemSpent(b, id) * OBJECT_SELL);

// Acheter les murs (Mehdi, 2027-01-01, 20:05 à 20:17) : environ 6 semaines de loyer (1.000 heures), payées par la société, à l'ouverture ou plus tard. Plus de loyer ensuite.
// `b.walls` = null (loué) ou { paid, at }. Ils prennent 1 % de leur prix par jour, jusqu'à + 30 %, et s'ajoutent au prix de vente : un placement sûr, moins rapide que les objets.
export const WALLS_HOURS = 1000;
export const WALLS_DAY_PCT = 1;
export const WALLS_MAX_PCT = 30;
export const wallsPrice = (district) => DISTRICT[district].rent * WALLS_HOURS;
export const wallsWorth = (b, now) => (b.walls ? Math.round((b.walls.paid * (100 + Math.min(WALLS_MAX_PCT, WALLS_DAY_PCT * daysOpen(b.walls.at, now)))) / 100) : 0);
export const readWalls = (w, now) => (w && Number.isFinite(w.paid) && Number.isFinite(w.at) ? { paid: Math.max(0, w.paid), at: Math.min(w.at, now) } : null);
export const barSpent = (b) => b.paid + placed(b).reduce((n, id) => n + itemSpent(b, id), 0);
const MIN_WORTH = 0.2; // un bar qui perd de l'argent se revend quand même 20 % de ce qu'il a coûté
// La valeur : l'investissement × la qualité. Qualité = ce qui reste par heure, comparé au même bar sans aucun bonus (× 0,8). Un bar à peine ouvert ou mal placé se vend à perte.
export const barWorth = (b, now) => {
  const plain = THEME[b.theme].counter + placed(b).reduce((n, id) => n + CITY_OBJECT[id].base * cityLevel(b, id), 0);
  const quality = (0.8 * (salesWithoutCrew(b) - DISTRICT[b.district].rent - THEME[b.theme].costs)) / plain; // le loyer compte toujours ici : les murs se paient à part
  return Math.round((barSpent(b) * (1 + b.renown / 100) * Math.max(MIN_WORTH, quality)) / 10) * 10 + wallsWorth(b, now); // sans l'équipe : elle ne part pas avec le bar
};
export const daysOpen = (opened, now) => Math.max(0, Math.floor((now - opened) / DAY));
export const daysToSell = (opened, now) => Math.max(0, Math.ceil((opened + SELL_DAYS * DAY - now) / DAY));

// La caisse de chaque bar, comme au bar classique.
export const cityCap = (b) => (DISTRICT[b.district].hours || CITY_CAP_HOURS) + hiredIn(b).reduce((n, r) => n + CREW[r].hours, 0) + b.longer;
export function settleBar(b, now) {
  const end = Math.min(now, b.from + cityCap(b) * HOUR);
  const more = (barSales(b) * ((BOOST_PCT / 100) * boostedMs(b.boost, b.last, end) - (SLOW_PCT / 100) * boostedMs(b.slow, b.last, end))) / HOUR; // la décision du jour, un imprévu pas payé
  return { ...b, pending: b.pending + (barRate(b) * Math.max(0, end - b.last)) / HOUR + more, last: Math.max(b.last, end) };
}
export const barPending = (b, now) => Math.floor(settleBar(b, now).pending);
export const barFull = (b, now) => now >= b.from + cityCap(b) * HOUR;
export const citySales = (city) => city.bars.reduce((n, b) => n + barSales(b), 0);

// Relit la ville d'une partie enregistrée ; ce qui est illisible est laissé de côté.
export function readCity(raw, now, clean) {
  if (!raw || typeof raw !== "object") return newCity();
  const taken = new Set();
  const bars = (Array.isArray(raw.bars) ? raw.bars : []).filter((b) => {
    const ok = b && typeof b.id === "string" && THEME[b.theme] && DISTRICT[b.district] && b.district !== "lake" && !taken.has(b.district) && [b.opened, b.from, b.last, b.pending].every(Number.isFinite) && Array.isArray(b.slots) && b.levels;
    if (ok) taken.add(b.district);
    return ok;
  }).map((b) => {
    const allowed = new Set(catalogue(b.theme).map((o) => o.id));
    const slots = Array.from({ length: PLACES }, (_, i) => (allowed.has(b.slots[i]) && b.slots.indexOf(b.slots[i]) === i && b.levels[b.slots[i]] > 0 ? b.slots[i] : null));
    const levels = Object.fromEntries(slots.filter(Boolean).map((id) => [id, Math.min(CITY_MAX_LEVEL, Math.floor(b.levels[id]) || 1)]));
    return { id: b.id, theme: b.theme, district: b.district, name: clean(b.name), paid: Number.isFinite(b.paid) && b.paid >= 0 ? b.paid : THEME[b.theme].price, opened: Math.min(b.opened, now), slots, levels, crew: Object.fromEntries(CREW_IDS.filter((r) => b.crew && typeof b.crew[r] === "string").slice(0, POSTS).map((r) => [r, clean(b.crew[r])])), walls: readWalls(b.walls, now), ...readMatch(b), pending: b.pending, from: Math.min(b.from, now), last: Math.min(b.last, now), ...readEffects(b) };
  });
  const sold = (Array.isArray(raw.sold) ? raw.sold : []).filter((s) => s && Number.isFinite(s.at) && Number.isFinite(s.opened) && Number.isFinite(s.price)).slice(-20).map((s) => ({ name: clean(s.name), theme: THEME[s.theme] ? s.theme : null, opened: s.opened, at: s.at, price: s.price }));
  return { group: clean(raw.group), big: raw.big === true, cheer: raw.cheer === true, opened: Number.isInteger(raw.opened) && raw.opened > 0 ? raw.opened : 0, dividends: Number.isInteger(raw.dividends) && raw.dividends > 0 ? raw.dividends : 0, bars, sold, day: typeof raw.day === "string" ? raw.day.slice(0, 10) : "", net: Number.isFinite(raw.net) ? raw.net : 0, tips: Number.isInteger(raw.tips) && raw.tips > 0 ? raw.tips : 0, beer: readBeer(raw.beer, now, clean), club: readClub(raw.club, now), trouble: readTrouble(raw.trouble, now, clean) };
}
