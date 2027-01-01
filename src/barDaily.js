// ============================================================
// BarLife, la décision du jour (accord de Mehdi, 2027-01-01) : une situation par jour, deux choix : un prudent, un risqué (« Mais ne faudrait-il pas qu'il puisse en perdre ? », même jour).
// Le choix prudent a un effet sûr :
//   cash   : de l'argent tout de suite (CASH_HOURS heures de gain), utile pour investir maintenant ;
//   boost  : plus de ventes pendant 24 heures, tant que la caisse tourne : pour qui revient souvent ;
//   longer : la caisse tourne plus longtemps jusqu'au prochain encaissement : pour qui revient peu ;
//   renown : la valeur du bar monte pour toujours : pour qui veut le revendre.
// Le choix risqué (bet) gagne plus en moyenne, mais peut coûter : ses chances et ses deux montants sont affichés avant de choisir.
// Calcul pur : l'application des effets est dans barLife.js (`decide`).
// ============================================================
import { SLOW_HOURS } from "./barTrouble.js";

export const CASH_HOURS = 4;
export const BET = { chance: 0.6, win: 14, lose: 8 }; // en heures de gain du bar
export const BOOST_PCT = 40;
export const BOOST_HOURS = 24;
export const LONGER_HOURS = 8;
export const RENOWN_PCT = 3;
export const RENOWN_MAX = 30;

// `people` ou `theme` : seulement pour un bar de ce quartier ou de ce thème. Choix prudent : [texte, effet] ; choix risqué : [texte, "bet", si ça marche, si ça rate].
export const SITUATIONS = [
  { text: "Une entreprise veut réserver tout le bar ce soir.", a: ["Accepter", "cash"], b: ["Organiser une grande soirée à la place", "bet", "La soirée est un succès !", "Presque personne n'est venu."] },
  { text: "Une journaliste prépare un article sur les bars du quartier.", a: ["Lui raconter ton histoire", "renown"], b: ["Lui faire tester une recette jamais essayée", "bet", "Elle a adoré, tout le monde en veut !", "La recette était ratée."] },
  { text: "Une musicienne cherche une scène.", a: ["Lui louer la salle", "cash"], b: ["Payer un grand concert", "bet", "Le concert affiche complet !", "La sono est tombée en panne."] },
  { text: "Les voisins trouvent la musique trop forte.", a: ["Baisser le son", "renown"], b: ["Continuer quand même", "bet", "Les voisins sont venus danser !", "Tu as reçu une amende."] },
  { text: "Une marque veut coller sa publicité sur ta vitrine.", a: ["Garder ta belle vitrine", "renown"], b: ["Signer un contrat avec elle", "bet", "La publicité attire du monde !", "La marque n'a jamais payé."] },
  { text: "La neige tombe sur BibaCity.", a: ["Offrir un bon feu et des jeux", "boost"], b: ["Livrer dans toute la ville", "bet", "Les commandes pleuvent !", "Le vélo de livraison a glissé."] },
  { text: "Ton équipe veut essayer de nouveaux horaires.", a: ["Ouvrir plus longtemps", "longer"], b: ["Tester une nuit blanche", "bet", "Le bar était plein jusqu'au matin !", "La nuit a été très calme."] },
  { text: "Un film se tourne dans la rue.", a: ["Nourrir toute l'équipe du film", "boost"], b: ["Prêter le bar comme décor", "bet", "Ton bar est dans le film !", "Ils ont cassé du mobilier."] },
  { people: "students", text: "Les examens sont finis.", a: ["Réserver la salle à une association", "cash"], b: ["Organiser un énorme tournoi", "bet", "Tout le Campus est venu !", "Un jeu a été cassé."] },
  { people: "students", text: "Des étudiants cherchent un endroit pour réviser.", a: ["Ouvrir jusqu'à tard", "longer"], b: ["Transformer la salle en bibliothèque", "bet", "La salle ne désemplit pas !", "Ils restent des heures sans commander."] },
  { people: "families", not: "spirits", text: "Un club de sport cherche un lieu pour son goûter.", a: ["Louer la salle", "cash"], b: ["Inviter tous les clubs de la ville", "bet", "Le goûter est une réussite !", "Le match a été annulé."] },
  { people: "families", not: "spirits", text: "Le marché s'installe devant chez toi.", a: ["Ouvrir dès l'aube", "longer"], b: ["Acheter tout un étal de produits", "bet", "Tout est vendu avant midi !", "La moitié s'est abîmée."] },
  { people: "travellers", text: "Les trains sont bloqués.", a: ["Rester ouvert toute la nuit", "longer"], b: ["Préparer cent repas", "bet", "Les voyageurs ont tout pris !", "Les trains sont repartis aussitôt."] },
  { people: "travellers", text: "Un car de voyageurs s'arrête devant le bar.", a: ["Préparer des paniers à emporter", "cash"], b: ["Leur proposer un repas complet", "bet", "Ils ont tout commandé !", "Ils sont partis sans payer."] },
  { people: "tourists", text: "Un guide de voyage prépare sa nouvelle édition.", a: ["Soigner l'accueil", "renown"], b: ["Acheter une page de publicité", "bet", "Les touristes affluent !", "La page est mal imprimée."] },
  { people: "tourists", text: "La Vieille Ville fête son histoire.", a: ["Servir en costume d'époque", "boost"], b: ["Financer le grand défilé", "bet", "Le défilé s'arrête chez toi !", "Il a plu toute la journée."] },
  { theme: "beer", text: "Une petite brasserie veut se faire connaître.", a: ["Organiser une visite des cuves", "boost"], b: ["Acheter toute sa production", "bet", "Elle a gagné une médaille !", "Le goût ne plaît pas."] },
  { theme: "wine", text: "Un vigneron passe dans le quartier.", a: ["Lui donner la parole", "renown"], b: ["Lui acheter ses caisses les plus chères", "bet", "Une grande année, tout est parti !", "Les bouchons ont abîmé le vin."] },
  { theme: "spirits", text: "Une distillerie voisine ouvre ses portes.", a: ["Organiser une visite guidée", "boost"], b: ["Investir dans ses coffrets cadeaux", "bet", "Les coffrets s'arrachent !", "Les coffrets prennent la poussière."] },
  { theme: "coffee", text: "Un concours de dessin sur mousse de lait se prépare.", a: ["Y envoyer ton équipe", "renown"], b: ["L'organiser chez toi", "bet", "Le public est au rendez-vous !", "La machine est tombée en panne."] },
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
  slow: raw.slow && Number.isFinite(raw.slow.from) && Number.isFinite(raw.slow.to) ? { from: raw.slow.from, to: Math.min(raw.slow.to, raw.slow.from + SLOW_HOURS * 3600000) } : null, // un imprévu pas payé (barTrouble.js)
  longer: raw.longer === LONGER_HOURS ? LONGER_HOURS : 0,
  renown: Number.isInteger(raw.renown) ? Math.max(0, Math.min(RENOWN_MAX, raw.renown)) : 0,
});
export const NO_EFFECTS = { boost: null, slow: null, longer: 0, renown: 0 };
