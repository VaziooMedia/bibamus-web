// ============================================================
// BarLife, les imprévus (demande de Mehdi, 2027-01-01 : « tenir un bar, c'est beaucoup d'imprévu, de charges et de problèmes »). Calcul pur ; appliqué par barLife.js.
// Deux ou trois par semaine avec un seul bar, un peu plus à chaque bar ouvert. Jamais plus d'un à la fois, donc un seul au retour d'une absence. Rien les SAFE_DAYS premiers jours.
// Chaque imprévu laisse choisir : payer tout de suite, ou ne rien payer et vendre moins pendant SLOW_HOURS heures. Sans réponse après ANSWER_HOURS heures, c'est le deuxième choix.
// Un contrat de protection (GUARD_DAYS jours) évite les imprévus de sa famille ; les factures (sans famille) ne s'évitent pas.
// Le hasard est tiré de la partie elle-même (`draw`) : fermer et rouvrir le jeu ne change pas le résultat.
// Limites : jamais sous 0 Caps, jamais de Fizz, et on ne perd jamais un bar.
// ============================================================
const HOUR = 3600 * 1000;
export const SAFE_DAYS = 3;
export const ANSWER_HOURS = 24;
export const SLOW_PCT = 40;
export const SLOW_HOURS = 24;
export const GUARD_DAYS = 7;
const EVERY = [64, 64, 52, 44, 36]; // heures entre deux imprévus, en moyenne, selon le nombre de bars (36 au plus vite)
const GUARD_HOURS = [4, 4, 5, 6, 7]; // le prix d'un contrat, en heures de gain d'un bar moyen

export const GUARDS = [
  { id: "bouncer", name: "Videur", text: "Bagarres et voleurs" },
  { id: "repair", name: "Entretien", text: "Pannes et fuites" },
  { id: "insurance", name: "Assurance", text: "Accidents et intempéries" },
];
export const GUARD = Object.fromEntries(GUARDS.map((g) => [g.id, g]));

// `pay` : [texte, prix en heures de gain du bar] ; `skip` : ne rien payer.
export const TROUBLES = [
  { id: "fight", guard: "bouncer", name: "Bagarre", text: "Une bagarre a éclaté. Des chaises sont cassées.", pay: ["Racheter des chaises", 8], skip: "Laisser les clients debout" },
  { id: "window", guard: "bouncer", name: "Vitrine brisée", text: "Ta vitrine a été brisée pendant la nuit.", pay: ["La remplacer", 10], skip: "Mettre des planches" },
  { id: "thief", guard: "bouncer", name: "Vol", text: "Quelqu'un est parti avec les verres et les plateaux.", pay: ["Tout racheter", 7], skip: "Servir avec ce qui reste" },
  { id: "fridge", guard: "repair", name: "Frigo en panne", text: "Le frigo est tombé en panne.", pay: ["Le réparer en urgence", 8], skip: "Attendre le réparateur" },
  { id: "leak", guard: "repair", name: "Fuite d'eau", text: "De l'eau coule du plafond.", pay: ["Appeler un plombier", 7], skip: "Poser des seaux" },
  { id: "till", guard: "repair", name: "Caisse en panne", text: "La caisse ne s'allume plus.", pay: ["En acheter une neuve", 7], skip: "Tout compter à la main" },
  { id: "storm", guard: "insurance", name: "Orage", text: "L'orage a inondé l'entrée.", pay: ["Faire sécher et nettoyer", 10], skip: "Fermer la moitié du bar" },
  { id: "slip", guard: "insurance", name: "Chute d'un client", text: "Un client a glissé. Sa veste est déchirée.", pay: ["Le dédommager", 7], skip: "Laisser la rumeur courir" },
  { id: "energy", guard: null, name: "Facture d'énergie", text: "La facture d'énergie est plus haute que prévu.", pay: ["La payer", 8], skip: "Baisser le chauffage" },
  { id: "hygiene", guard: null, name: "Contrôle d'hygiène", text: "Le contrôle d'hygiène demande des travaux.", pay: ["Faire les travaux", 8], skip: "Fermer une partie du bar" },
  { id: "supplier", guard: null, name: "Livraison plus chère", text: "Ton fournisseur augmente ses prix.", pay: ["Accepter la hausse", 5], skip: "Servir moins de choix" },
  { id: "sick", guard: null, name: "Équipe malade", text: "La moitié de l'équipe est malade.", pay: ["Prendre un renfort", 7], skip: "Faire sans eux" },
];
export const TROUBLE = Object.fromEntries(TROUBLES.map((t) => [t.id, t]));

// Un nombre entre 0 et 1, toujours le même pour la même partie et la même clé.
export function draw(seed, key) {
  let h = 2166136261;
  for (const c of `${seed}:${key}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const at = (list, n) => list[Math.min(n, list.length - 1)];
export const nextTrouble = (seed, n, bars, from) => from + at(EVERY, bars) * (0.6 + 0.8 * draw(seed, `when${n}`)) * HOUR;
export const firstTrouble = (born, now, bars) => nextTrouble(born, 0, bars, Math.max(now - 24 * HOUR, born + (SAFE_DAYS - 1) * 24 * HOUR));
// Jamais deux fois de suite le même.
export function pickTrouble(seed, n) {
  const i = Math.floor(draw(seed, `what${n}`) * TROUBLES.length);
  const before = n > 0 ? Math.floor(draw(seed, `what${n - 1}`) * TROUBLES.length) : -1;
  return TROUBLES[i === before ? (i + 5) % TROUBLES.length : i];
}
export const guardPrice = (hourly, bars) => Math.max(10, Math.round((hourly * at(GUARD_HOURS, bars)) / 10) * 10);

export const newTrouble = () => ({ n: 0, next: 0, issue: null, guards: {}, log: [] });
const OUTS = ["paid", "slow", "shield", "loss", "win"];
export function readTrouble(raw, now, clean) {
  if (!raw || typeof raw !== "object") return newTrouble();
  const i = raw.issue;
  return {
    n: Number.isInteger(raw.n) && raw.n >= 0 ? raw.n : 0,
    next: Number.isFinite(raw.next) ? raw.next : 0,
    issue: i && TROUBLE[i.id] && typeof i.barId === "string" && Number.isFinite(i.at) && Number.isFinite(i.cost) ? { id: i.id, barId: i.barId, at: Math.min(i.at, now), cost: Math.max(0, i.cost) } : null,
    guards: Object.fromEntries(GUARDS.filter((g) => raw.guards && Number.isFinite(raw.guards[g.id])).map((g) => [g.id, Math.min(raw.guards[g.id], now + GUARD_DAYS * 24 * HOUR)])),
    log: (Array.isArray(raw.log) ? raw.log : []).filter((l) => l && Number.isFinite(l.at) && OUTS.includes(l.out) && typeof l.text === "string").slice(-5).map((l) => ({ at: l.at, bar: clean(l.bar), text: l.text.slice(0, 60), out: l.out, n: Number.isFinite(l.n) ? l.n : 0 })),
  };
}
