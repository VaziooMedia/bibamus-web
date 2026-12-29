// ============================================================
// The Coin Flip (BibaPlay) : le tirage au hasard de la pièce.
// Le tirage se fait dans le navigateur, avec le générateur sécurisé du système (crypto.getRandomValues)
// quand il existe, sinon Math.random. Un seul bit, donc pile et face sont exactement équiprobables.
// Le résultat est décidé AVANT l'animation : l'animation s'arrange pour atterrir sur ce résultat.
// ============================================================

// « face » : le B de Bibamus (la face visible au repos). « pile » : la bouteille et ses éclats (Mehdi, 2026-12-29, 16:57 : « Face = B »).
export const COIN_SIDES = ["face", "pile"];
export const COIN_LABELS = { pile: "Pile", face: "Face" };

// La taille de la pièce et de son lancer selon la place disponible (`w` et `h` : la zone entre le titre et le bas de l'écran, en px).
// La pièce est au CENTRE de la zone, au repos ; le lancer monte au-dessus, le résultat (« Pile » / « Face ») s'écrit en dessous,
// et ni l'un ni l'autre ne décale la pièce. Au lancer, la pièce grossit de 18 % : elle doit rester dans la zone, en largeur et en hauteur.
export const COIN_BASE = 190; // l'ancienne taille, avant le 2026-12-29 à 19:00
export const COIN_MAX = 260;
export const COIN_MIN = COIN_BASE; // jamais plus petite qu'avant
export const COIN_TOSS_MIN = 80; // hauteur de lancer minimale voulue, en px
const PERSPECTIVE_GROWTH = 1.15; // la perspective agrandit d'environ 15 % ce qui s'approche de l'œil, au sommet du lancer
export const COIN_TOSS_ZOOM = 1.18;
export function coinLayout(w, h) {
  const half = Math.max(0, h) / 2;
  const byWidth = (Math.max(0, w) - 16) / COIN_TOSS_ZOOM;
  const budget = (half - 10) / PERSPECTIVE_GROWTH; // la place au-dessus du centre : le lancer + la demi-hauteur de la pièce agrandie (10 px de marge)
  const byHeight = (budget - COIN_TOSS_MIN) / (COIN_TOSS_ZOOM / 2);
  const size = Math.round(Math.max(COIN_MIN, Math.min(COIN_MAX, byWidth, byHeight)));
  const k = size / COIN_BASE;
  const toss = Math.round(Math.max(40, Math.min(0.68 * size, budget - (COIN_TOSS_ZOOM / 2) * size)));
  const thickness = Math.round(14 * k);
  return { size, toss, thickness, layers: thickness + 1, perspective: Math.round(900 * k), bounce: Math.round(9 * k), shadowDrop: Math.round(26 * k), shadowHeight: Math.round(22 * k), resultGap: 46 };
}

export function randomBit() {
  const c = typeof globalThis !== "undefined" ? globalThis.crypto : undefined;
  if (c && typeof c.getRandomValues === "function") {
    const a = new Uint8Array(1);
    c.getRandomValues(a);
    return a[0] & 1;
  }
  return Math.random() < 0.5 ? 0 : 1;
}

export function flipCoin() {
  return COIN_SIDES[randomBit()];
}

// Nombre de demi-tours à faire pour partir de la face `from` et atterrir sur la face `to` (toujours un nombre pair pour la même face,
// impair pour l'autre) : entre `min` et `min + 4`, au hasard (l'aspect seulement ; le résultat est déjà décidé).
export function halfTurnsFor(from, to, min = 8) {
  let k = min + Math.floor(Math.random() * 5);
  if ((k % 2 === 0) !== (from === to)) k += 1;
  return k;
}
