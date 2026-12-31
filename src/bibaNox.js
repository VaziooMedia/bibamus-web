// ============================================================
// BibaNox (BibaPlay) : les règles du jeu, en calcul pur (aucun affichage, aucun stockage). L'écran est dans components/BibaNoxScreen.jsx.
//
// Une partie = 6 soirées. À chaque soirée : 40 cartes mélangées (4 familles de 1 à 10), 7 en main, 4 services et 3 changements.
// Un service = 1 à 4 cartes. Score = (somme des points des cartes) × Ambiance. L'Ambiance part de la meilleure combinaison, puis les Habitués la changent.
// Objectif atteint : on recrute un Habitué (1 parmi 3), puis soirée suivante. Plus de service et objectif manqué : la partie s'arrête.
// Tout le hasard vient de `rng` (un entier gardé dans la partie) : la même graine donne la même partie, ce qui servira à « La Soirée du jour » (les mêmes cartes pour tous).
// ============================================================

export const FAMILIES = ["beer", "wine", "cocktail", "soft"];

// Des styles, jamais des marques. L'ordre (1 à 10) n'est qu'un nombre de points : il ne suit pas le degré d'alcool.
export const CARD_NAMES = {
  beer: ["Table", "Pils", "Blanche", "Ambrée", "Saison", "IPA", "Stout", "Kriek", "Triple", "Gueuze"],
  wine: ["Rosé", "Blanc", "Rouge", "Muscat", "Pétillant", "Crémant", "Moelleux", "Orange", "Porto", "Xérès"],
  cocktail: ["Spritz", "Mule", "Mojito", "Sour", "Daiquiri", "Paloma", "Bellini", "Margarita", "Negroni", "Mai Tai"],
  soft: ["Eau", "Limonade", "Tonic", "Jus", "Thé glacé", "Cola", "Ginger", "Kombucha", "Kéfir", "Mocktail"],
};

export const HAND_SIZE = 7;
export const MAX_SERVE = 4;
export const SERVICES = 4;
export const CHANGES = 3;
export const TARGETS = [240, 450, 700, 1200, 1900, 2850];
export const NIGHTS = TARGETS.length;

// Les combinaisons, de la plus forte à la plus faible : c'est la première qui convient qui compte.
export const COMBOS = [
  { id: "royale", name: "Suite royale", mult: 12, rule: "4 qui se suivent, même famille" },
  { id: "carre", name: "Carré", mult: 10, rule: "4 fois le même nombre" },
  { id: "suite4", name: "Grande suite", mult: 6, rule: "4 nombres qui se suivent" },
  { id: "tournee4", name: "Grande tournée", mult: 5, rule: "4 de la même famille" },
  { id: "brelan", name: "Brelan", mult: 5, rule: "3 fois le même nombre" },
  { id: "doublepaire", name: "Double paire", mult: 4, rule: "2 paires" },
  { id: "suite3", name: "Suite", mult: 4, rule: "3 nombres qui se suivent" },
  { id: "tournee3", name: "Tournée", mult: 3, rule: "3 de la même famille" },
  { id: "plateau", name: "Plateau varié", mult: 2, rule: "Les 4 familles" },
  { id: "paire", name: "Paire", mult: 2, rule: "2 fois le même nombre" },
  { id: "service", name: "Simple service", mult: 1, rule: "Tout le reste" },
];
const COMBO = Object.fromEntries(COMBOS.map((c) => [c.id, c]));

// Les Habitués. `tip` : un conseil ou un exemple, affiché seulement dans « Comment jouer ». `locked` : à débloquer (un par partie qui atteint la soirée 3), dans cet ordre.
export const REGULARS = [
  { id: "brasseur", name: "Le Brasseur", rule: "+3 d'Ambiance par bière servie", tip: "3 bières = +9.\nVise les bières, même les petites." },
  { id: "sommeliere", name: "La Sommelière", rule: "Les vins comptent triple", tip: "Un vin de 8 vaut 24 points.\nGarde tes vins les plus hauts." },
  { id: "barman", name: "Le Barman", rule: "Ambiance × 2 avec au moins 2 cocktails", tip: "Glisse 2 cocktails dans chaque service." },
  { id: "bob", name: "Bob", rule: "Un soft complète une tournée et donne +2 d'Ambiance", tip: "2 bières et 1 soft font une Tournée.\nChaque soft servi ajoute +2." },
  { id: "jumeaux", name: "Les Jumeaux", rule: "+5 d'Ambiance s'il y a une paire", tip: "2 cartes avec le même nombre suffisent.\nÇa marche aussi avec un brelan ou un carré." },
  { id: "presse", name: "Le Pressé", rule: "Ambiance × 2 au premier service", tip: "Prépare un gros premier service : utilise tes changements avant." },
  { id: "couchetard", name: "Le Couche-tard", rule: "Ambiance × 3 au dernier service", tip: "Garde tes meilleures cartes pour la fin de la soirée." },
  { id: "discrete", name: "La Discrète", rule: "+6 d'Ambiance si tu sers 3 boissons ou moins", tip: "3 bières seules peuvent rapporter plus que 3 bières et une autre carte." },
  { id: "serveuse", name: "La Serveuse", rule: "Un service et un changement de plus par soirée", tip: "Utile avec n'importe quelles cartes." },
  { id: "conteur", name: "Le Conteur", rule: "+1 d'Ambiance à chaque tournée servie, pour toute la partie", tip: "Plus tu sers de tournées, plus il devient fort.\nÀ recruter tôt." },
  { id: "dj", name: "La DJ", rule: "+1 d'Ambiance par Habitué présent", tip: "Elle compte aussi : avec 4 Habitués, +4 à chaque service.", locked: true },
  { id: "voyageuse", name: "La Voyageuse", rule: "Ambiance × 2 avec les 4 familles", tip: "Sers une bière, un vin, un cocktail et un soft ensemble.", locked: true },
  { id: "matheux", name: "Le Matheux", rule: "+5 points par carte de 1 à 4", tip: "Tes petites cartes deviennent bonnes : un 2 vaut 7 points.", locked: true },
  { id: "funambule", name: "La Funambule", rule: "Ambiance × 2 sur une suite", tip: "3 nombres qui se suivent suffisent, par exemple 5, 6 et 7.", locked: true },
];
export const REGULAR = Object.fromEntries(REGULARS.map((r) => [r.id, r]));
export const LOCKED_IDS = REGULARS.filter((r) => r.locked).map((r) => r.id);

// Les soirées spéciales : une à la soirée 3, une autre à la soirée 6.
export const EVENTS = {
  fut: { name: "Panne de fût", rule: "Les bières ne rapportent aucun point" },
  controle: { name: "Contrôle surprise", rule: "Un seul changement ce soir" },
  serre: { name: "Bar bondé", rule: "6 cartes en main au lieu de 7" },
  fete: { name: "Enterrement de vie de garçon", rule: "Un service de plus, mais objectif + 30 %" },
};
const EVENT_NIGHTS = [2, 5]; // numéros de soirée à partir de 0

// ---------------------------------------------------------------- Hasard à graine (mulberry32)
function nextRandom(state) {
  const s = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return { state: s, value: ((t ^ (t >>> 14)) >>> 0) / 4294967296 };
}
function shuffle(list, state) {
  const out = [...list];
  let s = state;
  for (let i = out.length - 1; i > 0; i--) {
    const r = nextRandom(s);
    s = r.state;
    const j = Math.floor(r.value * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return { list: out, state: s };
}

// Une carte est un entier de 0 à 39.
export const familyOf = (card) => FAMILIES[Math.floor(card / 10)];
export const valueOf = (card) => (card % 10) + 1;
export const nameOf = (card) => CARD_NAMES[familyOf(card)][card % 10];
const DECK = Array.from({ length: 40 }, (_, i) => i);

// ---------------------------------------------------------------- Combinaisons
const longestRun = (values) => {
  const set = new Set(values);
  let best = 0;
  set.forEach((v) => {
    let n = 1;
    while (set.has(v + n)) n++;
    best = Math.max(best, n);
  });
  return best;
};

export function comboOf(cards, regulars = []) {
  const values = cards.map(valueOf);
  const counts = Object.values(values.reduce((m, v) => ({ ...m, [v]: (m[v] || 0) + 1 }), {})).sort((a, b) => b - a);
  const fam = Object.fromEntries(FAMILIES.map((f) => [f, cards.filter((c) => familyOf(c) === f).length]));
  // Bob : un soft (un seul) complète une tournée d'une autre famille.
  const joker = regulars.includes("bob") && fam.soft > 0 ? 1 : 0;
  const same = Math.max(fam.soft, ...["beer", "wine", "cocktail"].map((f) => (fam[f] ? fam[f] + joker : 0)));
  const run = longestRun(values);
  let id = "service";
  if (run >= 4 && same >= 4) id = "royale";
  else if (counts[0] >= 4) id = "carre";
  else if (run >= 4) id = "suite4";
  else if (same >= 4) id = "tournee4";
  else if (counts[0] >= 3) id = "brelan";
  else if (counts[0] === 2 && counts[1] === 2) id = "doublepaire";
  else if (run >= 3) id = "suite3";
  else if (same >= 3) id = "tournee3";
  else if (FAMILIES.every((f) => fam[f])) id = "plateau";
  else if (counts[0] === 2) id = "paire";
  return { ...COMBO[id], fam, pair: counts[0] >= 2, same, run };
}

// Les combinaisons faisables avec cette main (pour l'aide-mémoire).
export function possibleCombos(run) {
  const found = new Set();
  for (let m = 1; m < 1 << run.hand.length; m++) {
    const cards = run.hand.filter((_, i) => (m >> i) & 1);
    if (cards.length <= MAX_SERVE) found.add(comboOf(cards, run.regulars).id);
  }
  return found;
}

// Le score d'un service, étape par étape (l'écran rejoue ces étapes l'une après l'autre).
export function scoreServe(run, cards) {
  const has = (id) => run.regulars.includes(id);
  const combo = comboOf(cards, run.regulars);
  const cardPoints = cards.map((c) => (run.event === "fut" && familyOf(c) === "beer" ? 0 : valueOf(c)));
  let points = cardPoints.reduce((a, b) => a + b, 0);
  let mult = combo.mult;
  const steps = [{ by: null, points, mult }];
  const lastService = run.services === 1;
  const firstService = run.served === 0;
  const push = (by) => steps.push({ by, points, mult });
  // D'abord les points, puis les Ambiances qui s'ajoutent, puis celles qui se multiplient : l'ordre de recrutement ne change rien.
  if (has("sommeliere") && combo.fam.wine) {
    points += 2 * cards.filter((c) => familyOf(c) === "wine").reduce((a, c) => a + valueOf(c), 0);
    push("sommeliere");
  }
  if (has("matheux")) {
    const n = cards.filter((c) => valueOf(c) <= 4).length;
    if (n) {
      points += 5 * n;
      push("matheux");
    }
  }
  const add = (id, n) => {
    if (has(id) && n > 0) {
      mult += n;
      push(id);
    }
  };
  const isRound = combo.same >= 3;
  add("brasseur", 3 * combo.fam.beer);
  add("jumeaux", combo.pair ? 5 : 0);
  add("discrete", cards.length <= 3 ? 6 : 0);
  add("bob", 2 * combo.fam.soft);
  add("conteur", run.tales + (isRound ? 1 : 0));
  add("dj", run.regulars.length);
  const times = (id, ok, n) => {
    if (has(id) && ok) {
      mult *= n;
      push(id);
    }
  };
  times("barman", combo.fam.cocktail >= 2, 2);
  times("voyageuse", FAMILIES.every((f) => combo.fam[f]), 2);
  times("funambule", combo.run >= 3, 2);
  times("presse", firstService, 2);
  times("couchetard", lastService, 3);
  return { combo, steps, points, mult, total: points * mult, tale: has("conteur") && isRound };
}

// ---------------------------------------------------------------- Déroulement
const sortHand = (hand) => [...hand].sort((a, b) => valueOf(a) - valueOf(b) || a - b);

function startNight(run) {
  const { list, state } = shuffle(DECK, run.rng);
  const event = run.events[run.night] || null;
  const size = event === "serre" ? HAND_SIZE - 1 : HAND_SIZE;
  return {
    ...run,
    rng: state,
    phase: "play",
    event,
    handSize: size,
    hand: sortHand(list.slice(0, size)),
    deck: list.slice(size),
    score: 0,
    served: 0,
    services: SERVICES + (event === "fete" ? 1 : 0) + (run.regulars.includes("serveuse") ? 1 : 0),
    changes: (event === "controle" ? 1 : CHANGES) + (run.regulars.includes("serveuse") ? 1 : 0),
    target: event === "fete" ? Math.round((TARGETS[run.night] * 1.3) / 10) * 10 : TARGETS[run.night],
    offer: [],
  };
}

// `available` : les Habitués débloqués sur ce compte.
export function newRun(seed, available) {
  const { list, state } = shuffle(Object.keys(EVENTS), seed | 0);
  const events = Object.fromEntries(EVENT_NIGHTS.map((n, i) => [n, list[i]]));
  return startNight({ seed, rng: state, night: 0, regulars: [], tales: 0, total: 0, best: 0, events, available: [...available] });
}

// ---------------------------------------------------------------- La soirée guidée
// Une vraie partie, dont la première main et les 8 cartes suivantes sont choisies pour montrer une Tournée, un changement, puis une autre Tournée.
// `guide` : 1 = pendant la première soirée, 2 = le guide a fini de montrer la main (il reste le mot sur les Habitués), 0 = passé.
const cardOf = (family, value) => FAMILIES.indexOf(family) * 10 + value - 1;
export const GUIDE = {
  round: [cardOf("beer", 6), cardOf("beer", 9), cardOf("beer", 10)],
  extra: cardOf("wine", 7),
  discard: [cardOf("wine", 1), cardOf("cocktail", 3), cardOf("soft", 4), cardOf("beer", 1)],
  second: [cardOf("wine", 2), cardOf("wine", 5), cardOf("wine", 10), cardOf("soft", 9)],
};
const GUIDE_HAND = [...GUIDE.round, GUIDE.extra, ...GUIDE.discard.slice(0, 3)];
const GUIDE_DRAWS = [GUIDE.discard[3], cardOf("cocktail", 7), cardOf("soft", 9), cardOf("wine", 10), cardOf("wine", 2), cardOf("wine", 5), cardOf("beer", 3), cardOf("cocktail", 1)];
export function guidedRun(seed, available) {
  const run = newRun(seed, available);
  const fixed = [...GUIDE_HAND, ...GUIDE_DRAWS];
  const rest = [...run.hand, ...run.deck].filter((c) => !fixed.includes(c));
  return { ...run, guide: 1, hand: sortHand(GUIDE_HAND), deck: [...GUIDE_DRAWS, ...rest] };
}
// Ce que le guide attend maintenant : les cartes à toucher, puis le bouton. Déduit de la partie, donc on peut quitter et revenir.
export function guideStep(run, sel) {
  if (run.guide !== 1 || run.phase !== "play" || run.night !== 0) return null;
  const want = (id, cards, action) => {
    const missing = cards.filter((c) => !sel.includes(c));
    return missing.length ? { id, cards: missing } : { id: `${id}-${action}`, action };
  };
  if (run.served === 0) return GUIDE.round.some((c) => !sel.includes(c)) ? want("round", GUIDE.round) : want("extra", [GUIDE.extra], "serve");
  if (run.served === 1 && run.changes === CHANGES) return want("discard", GUIDE.discard, "change");
  if (run.served === 1) return want("second", GUIDE.second, "serve");
  return { id: "free" };
}

function draw(run, used) {
  const hand = run.hand.filter((c) => !used.includes(c));
  const n = Math.min(run.handSize - hand.length, run.deck.length);
  return { hand: sortHand([...hand, ...run.deck.slice(0, n)]), deck: run.deck.slice(n) };
}

const validPick = (run, cards) => run.phase === "play" && cards.length >= 1 && cards.length <= MAX_SERVE && new Set(cards).size === cards.length && cards.every((c) => run.hand.includes(c));

export function change(run, cards) {
  if (!validPick(run, cards) || run.changes < 1) return run;
  return { ...run, ...draw(run, cards), changes: run.changes - 1 };
}

export function serve(run, cards) {
  if (!validPick(run, cards) || run.services < 1) return run;
  const s = scoreServe(run, cards);
  const next = {
    ...run,
    ...draw(run, cards),
    score: run.score + s.total,
    total: run.total + s.total,
    best: Math.max(run.best, s.total),
    tales: run.tales + (s.tale ? 1 : 0),
    services: run.services - 1,
    served: run.served + 1,
  };
  if (next.score >= next.target) {
    if (next.night === NIGHTS - 1) return { ...next, phase: "won" };
    const { list, state } = shuffle(next.available.filter((id) => !next.regulars.includes(id)), next.rng);
    return { ...next, rng: state, phase: "recruit", offer: list.slice(0, 3) };
  }
  return next.services === 0 ? { ...next, phase: "lost" } : next;
}

export function recruit(run, id) {
  if (run.phase !== "recruit" || !run.offer.includes(id)) return run;
  return startNight({ ...run, guide: 0, regulars: [...run.regulars, id], night: run.night + 1 });
}

export const isOver = (run) => run.phase === "won" || run.phase === "lost";
// Une partie terminée qui a atteint la soirée 3 débloque l'Habitué suivant.
export const nextUnlock = (run, unlocked) => (isOver(run) && run.night >= 2 ? LOCKED_IDS.find((id) => !unlocked.includes(id)) || null : null);
