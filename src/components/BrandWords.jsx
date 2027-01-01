// Dans un texte d'aide : les noms « Biba… », « BibAtlas » et « BarLife » en gras, début en blanc et fin en vert fluo (règle bicolore de Bibamus, « Bibax » compris) ; « Caps » et « Fizz » en gras.
// Demande de Mehdi pour les règles de BarLife, 2027-01-01. Parcourt tout ce qu'il contient : les textes restent écrits normalement dans le code.
import React from "react";
import { COLORS } from "../constants.js";

const WORDS = /(BarLife|BibAtlas|Biba(?:x|[A-Z][A-Za-z]*)|Caps|Fizz)(?![A-Za-z])/;
const SPLIT = /^(Bar|Biba(?=x|[A-Z])|Bib)(.+)$/;
const word = (w, key) => {
  const m = w.match(SPLIT);
  return <strong key={key} style={{ fontWeight: 700 }}>{m ? <>{m[1]}<span style={{ color: COLORS.amber }}>{m[2]}</span></> : w}</strong>;
};
function rich(node) {
  if (typeof node === "string") {
    const parts = node.split(WORDS);
    return parts.length === 1 ? node : <span>{parts.map((p, i) => (i % 2 ? word(p, i) : p))}</span>; // un seul morceau : un titre en flex ne l'écarte pas
  }
  if (Array.isArray(node)) return node.map((n, i) => (typeof n === "string" ? <React.Fragment key={i}>{rich(n)}</React.Fragment> : rich(n)));
  if (React.isValidElement(node) && node.props.children !== undefined) return React.cloneElement(node, undefined, ...[].concat(rich(node.props.children)));
  return node;
}
export const BrandWords = ({ children }) => <>{React.Children.map(children, rich)}</>;
