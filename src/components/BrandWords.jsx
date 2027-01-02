// Dans un texte : les noms « Biba… », « BibAtlas », « BarLife », « GlowMap » et « FizzWallet » en gras, début en blanc et fin en vert fluo (règle bicolore de Bibamus, « Bibax » compris).
// Le mot « Fizz » a son style à lui : « Fiz » en blanc, le dernier « z » en vert fluo (idée de Mehdi, 2027-01-01, 19:50), sauf dans « FizzWallet ».
// « Bibamus » : B blanc, i vert, ba blanc, mus vert (Mehdi, 2027-01-01, 20:57).
// Parcourt tout ce qu'il contient : les textes restent écrits normalement dans le code. `FizzWords` ne touche qu'à « Fizz » et « FizzWallet » (confirmations et messages de toute l'app).
// À laisser simple : les petites lignes grises (« Fizz par heure »), les textes roses et les boutons verts, où le « z » ne se verrait pas.
import React from "react";
import { COLORS } from "../constants.js";

const WORDS = /(Bibamus|BarLife|GlowMap|BibAtlas|Biba(?:x|[A-Z][A-Za-z]*)|FizzWallet|Fizz)(?![A-Za-z])/;
const FIZZ = /(FizzWallet|Fizz)(?![A-Za-z])/;
const SPLIT = /^(Bar|Glow|Biba(?=x|[A-Z])|Bib|Fizz(?=W)|Fiz)(.+)$/;
const word = (w, key, weight) => {
  if (w === "Bibamus") return <strong key={key} data-brand style={{ fontWeight: weight, color: COLORS.ink }}>B<span style={{ color: COLORS.amber }}>i</span>ba<span style={{ color: COLORS.amber }}>mus</span></strong>;
  const m = w.match(SPLIT);
  return <strong key={key} data-brand style={{ fontWeight: weight }}>{m ? <><span style={m[1] === "Fiz" ? { color: COLORS.ink } : undefined}>{m[1]}</span><span style={{ color: COLORS.amber }}>{m[2]}</span></> : w}</strong>;
};
function rich(node, words, weight) {
  if (typeof node === "string") {
    const parts = node.split(words);
    return parts.length === 1 ? node : <span>{parts.map((p, i) => (i % 2 ? word(p, i, weight) : p))}</span>; // un seul morceau : un titre en flex ne l'écarte pas
  }
  if (Array.isArray(node)) return node.map((n, i) => (typeof n === "string" ? <React.Fragment key={i}>{rich(n, words, weight)}</React.Fragment> : rich(n, words, weight)));
  if (React.isValidElement(node) && node.props.children !== undefined) return React.cloneElement(node, undefined, ...[].concat(rich(node.props.children, words, weight)));
  return node;
}
// `title` : dans un titre, le mot garde l'épaisseur du titre.
export const BrandWords = ({ children, title = false }) => <>{React.Children.map(children, (c) => rich(c, WORDS, title ? "inherit" : 700))}</>;
export const FizzWords = ({ children, title = false }) => <>{React.Children.map(children, (c) => rich(c, FIZZ, title ? "inherit" : 700))}</>;
