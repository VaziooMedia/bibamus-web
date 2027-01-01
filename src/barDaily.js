// ============================================================
// BarLife, la décision du jour (accord de Mehdi, 2027-01-01) : une situation par jour, deux choix, pas de hasard et pas de bonne réponse unique.
// Les deux effets d'une situation sont toujours de nature différente ; le meilleur dépend de la façon de jouer :
//   cash   : de l'argent tout de suite (CASH_HOURS heures de gain), utile pour investir maintenant ;
//   boost  : plus de ventes pendant 24 heures, tant que la caisse tourne : pour qui revient souvent ;
//   longer : la caisse tourne plus longtemps jusqu'au prochain encaissement : pour qui revient peu ;
//   renown : la valeur du bar monte pour toujours : pour qui veut le revendre.
// Calcul pur : l'application des effets est dans barLife.js (`decide`).
// ============================================================
export const CASH_HOURS = 4;
export const BOOST_PCT = 40;
export const BOOST_HOURS = 24;
export const LONGER_HOURS = 8;
export const RENOWN_PCT = 3;
export const RENOWN_MAX = 30;

// `people` ou `theme` : seulement pour un bar de ce quartier ou de ce thème. Chaque choix : [texte, effet].
export const SITUATIONS = [
  { text: "Une entreprise veut réserver tout le bar ce soir.", a: ["Accepter", "cash"], b: ["Rester ouvert à tous", "renown"] },
  { text: "Une journaliste prépare un article sur les bars du quartier.", a: ["Lui raconter ton histoire", "renown"], b: ["Lancer plutôt une journée spéciale", "boost"] },
  { text: "Une musicienne cherche une scène.", a: ["Organiser un concert", "boost"], b: ["Lui louer la salle", "cash"] },
  { text: "Les voisins trouvent la musique trop forte.", a: ["Baisser le son", "renown"], b: ["Jouer doucement, mais plus tard", "longer"] },
  { text: "Une marque veut coller sa publicité sur ta vitrine.", a: ["Accepter", "cash"], b: ["Garder ta belle vitrine", "renown"] },
  { text: "La neige tombe sur BibaCity.", a: ["Livrer à domicile", "longer"], b: ["Offrir un bon feu et des jeux", "boost"] },
  { text: "Ton équipe veut essayer de nouveaux horaires.", a: ["Ouvrir plus longtemps", "longer"], b: ["Vendre les vieux meubles d'abord", "cash"] },
  { text: "Un film se tourne dans la rue.", a: ["Louer le bar comme décor", "cash"], b: ["Nourrir toute l'équipe du film", "boost"] },
  { people: "students", text: "Les examens sont finis.", a: ["Organiser un tournoi de jeux", "boost"], b: ["Réserver la salle à une association", "cash"] },
  { people: "students", text: "Des étudiants cherchent un endroit pour réviser.", a: ["Ouvrir jusqu'à tard", "longer"], b: ["Créer un coin calme", "renown"] },
  { people: "families", not: "spirits", text: "Un club de sport cherche un lieu pour son goûter.", a: ["Louer la salle", "cash"], b: ["Inviter toutes les familles", "boost"] },
  { people: "families", not: "spirits", text: "Le marché s'installe devant chez toi.", a: ["Ouvrir dès l'aube", "longer"], b: ["Cuisiner les produits du marché", "renown"] },
  { people: "travellers", text: "Les trains sont bloqués.", a: ["Rester ouvert toute la nuit", "longer"], b: ["Offrir une boisson chaude", "renown"] },
  { people: "travellers", text: "Un car de voyageurs s'arrête devant le bar.", a: ["Préparer des paniers à emporter", "cash"], b: ["Leur faire une visite guidée", "boost"] },
  { people: "tourists", text: "Un guide de voyage prépare sa nouvelle édition.", a: ["Soigner l'accueil", "renown"], b: ["Vendre des cartes postales", "cash"] },
  { people: "tourists", text: "La Vieille Ville fête son histoire.", a: ["Servir en costume d'époque", "boost"], b: ["Suivre la fête jusqu'au bout", "longer"] },
  { theme: "beer", text: "Une petite brasserie veut se faire connaître.", a: ["Organiser une visite des cuves", "boost"], b: ["Vendre ses coffrets cadeaux", "cash"] },
  { theme: "wine", text: "Un vigneron passe dans le quartier.", a: ["Lui donner la parole", "renown"], b: ["Vendre ses coffrets cadeaux", "cash"] },
  { theme: "spirits", text: "Une distillerie voisine ouvre ses portes.", a: ["Organiser une visite guidée", "boost"], b: ["Vendre ses coffrets cadeaux", "cash"] },
  { theme: "coffee", text: "Un concours de dessin sur mousse de lait se prépare.", a: ["L'accueillir chez toi", "boost"], b: ["Y envoyer ton équipe", "renown"] },
];

const pad = (n) => String(n).padStart(2, "0");
export const dayKey = (now) => {
  const d = new Date(now);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
const dayNumber = (now) => {
  const d = new Date(now);
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
};
// La situation du jour : chaque bar à son tour, puis chaque situation possible pour ce bar à son tour. `bars` : [{ id, people, theme }].
export function situationOf(bars, now) {
  if (bars.length === 0) return null;
  const n = dayNumber(now);
  const pick = (day, shift = 0) => {
    const b = bars[day % bars.length];
    const list = SITUATIONS.filter((s) => (!s.people || s.people === b.people) && (!s.theme || s.theme === b.theme) && (!s.not || s.not !== b.theme));
    const step = list.length % 3 ? 3 : list.length % 5 ? 5 : 7; // premier avec la longueur : toute la liste y passe avant de recommencer
    return { barId: b.id, ...list[(Math.floor(day / bars.length) * step + (day % bars.length) * 4 + shift) % list.length] };
  };
  // Jamais la même situation deux jours de suite, même dans deux bars différents.
  const near = [pick(n - 1).text, pick(n + 1).text, pick(n - 1, 1).text];
  return [0, 1, 2, 3].map((shift) => pick(n, shift)).find((s, i) => (i === 0 ? s.text !== near[0] : !near.includes(s.text))) || pick(n);
}
// Les heures d'un intervalle qui tombent pendant les 24 heures de ventes en plus.
export const boostedMs = (boost, from, to) => (boost ? Math.max(0, Math.min(to, boost.to) - Math.max(from, boost.from)) : 0);
// Relit les effets d'un bar enregistré.
export const readEffects = (raw) => ({
  boost: raw.boost && Number.isFinite(raw.boost.from) && Number.isFinite(raw.boost.to) ? { from: raw.boost.from, to: Math.min(raw.boost.to, raw.boost.from + BOOST_HOURS * 3600000) } : null,
  longer: raw.longer === LONGER_HOURS ? LONGER_HOURS : 0,
  renown: Number.isInteger(raw.renown) ? Math.max(0, Math.min(RENOWN_MAX, raw.renown)) : 0,
});
export const NO_EFFECTS = { boost: null, longer: 0, renown: 0 };
