// GlowMap : les règles, derrière le « ? » (même feuille que BarLife, voir RulesBook.jsx). Les nombres viennent du code ou de la Gestion.
import { KNOWN, MASTERED } from "../data/quest.js";
import { HelpButton, RulesBook } from "./RulesBook.jsx";

const book = (a) => [
  ["La carte", [
    ["Le but", ["Allume les communes de Belgique en y découvrant des lieux.", "Plus tu contribues dans une commune, plus elle brille."]],
    ["Les trois paliers", ["**Allumée** : 1 point.", `**Connue** : ${KNOWN} points.`, `**Maîtrisée** : ${MASTERED} points.`]],
    ["Les communes en pointillé", ["Elles n'ont encore aucun lieu dans BibAtlas.", `Le tout premier lieu y rapporte **${a.first} Fizz**, une fois validé par Bibamus.`, "Une seule personne par commune peut les gagner."]],
  ]],
  ["Tes points", [
    ["Gagner des points", ["Checker un lieu : **1 point**.", "Le noter : **1 point** de plus.", "Ajouter un lieu manquant : **3 points**, une fois validé.", "Une suggestion acceptée sur un lieu : **3 points**.", "Un lieu checké dix fois compte une seule fois."]],
  ]],
  ["Tes Fizz", [
    ["Ce que tu gagnes", [`Allumer une commune : **${a.light} Fizz**.`, `La maîtriser : **${a.master} Fizz**.`, `Ajouter le tout premier lieu d'une commune : **${a.first} Fizz**.`]],
    ["Le maximum", [`${a.week} Fizz par semaine au **maximum**.`, "Les premiers lieux d'une commune n'entrent pas dans ce maximum."]],
  ]],
  ["Bon à savoir", [
    ["Avant GlowMap", ["Tout ce que tu avais fait avant le jeu compte sur ta carte.", "Ça ne rapporte pas de Fizz."]],
    ["Qui voit ta carte", ["Personne d'autre que toi."]],
  ]],
];
export const QuestRules = ({ amounts, onClose }) => <RulesBook parts={book(amounts)} onClose={onClose} />;
export const QuestHelp = ({ about, amounts }) => <HelpButton about={about} parts={() => book(amounts)} />;
