// ============================================================
// The Number Draw (BibaPlay) : le tirage au sort de numéros dans une plage au choix.
// De 1 à 9 numéros, tirés au hasard dans une plage comprise entre 1 et 100 (par défaut de 1 à 100), SANS doublon (comme un tirage de loto) :
// un numéro sorti ne ressort pas dans le même tirage. Le tirage se fait dans le navigateur, avec le générateur sécurisé du système
// (crypto.getRandomValues) quand il existe, sinon Math.random. Le résultat est décidé AVANT l'animation.
// Le tri (croissant ou ordre du tirage) ne change que l'ordre d'affichage, jamais les numéros tirés.
// ============================================================

export const MIN_VALUE = 1;
export const MAX_VALUE = 100;
export const MIN_COUNT = 1;
export const MAX_COUNT = 9;
export const DEFAULT_COUNT = 3;
export const DRAW_STEP_MS = 170; // l'écart entre l'arrêt de deux boules voisines
export const DRAW_FIRST_STOP_MS = 800; // l'arrêt de la première boule
export const DRAW_TICK_MS = 60; // le rythme auquel les chiffres défilent

// Un entier tiré au hasard entre 0 et n - 1, sans biais : on écarte les tirages du « reste » qui ferait préférer les petits nombres.
export function randomInt(n, source) {
  const k = Math.floor(n);
  if (!(k > 1)) return 0;
  const c = source !== undefined ? source : typeof globalThis !== "undefined" ? globalThis.crypto : undefined;
  if (c && typeof c.getRandomValues === "function") {
    const limit = Math.floor(4294967296 / k) * k;
    const a = new Uint32Array(1);
    for (let guard = 0; guard < 64; guard++) {
      c.getRandomValues(a);
      if (a[0] < limit) return a[0] % k;
    }
  }
  return Math.floor(Math.random() * k);
}

export const clampValue = (v) => Math.min(MAX_VALUE, Math.max(MIN_VALUE, Math.round(v)));
export const clampCount = (n) => Math.min(MAX_COUNT, Math.max(MIN_COUNT, Math.round(n)));

// Combien de numéros différents la plage contient.
export const rangeSize = (min, max) => Math.max(0, max - min + 1);

// Le nombre de numéros réellement tirés : celui qu'on a choisi, mais pas plus que la plage n'a de numéros différents.
export const effectiveCount = (count, min, max) => Math.max(MIN_COUNT, Math.min(clampCount(count), rangeSize(min, max)));

// Ce que l'on a tapé dans une case : un entier de 1 à 3 chiffres, sinon rien.
export function parseValue(text) {
  const t = String(text === undefined || text === null ? "" : text).trim();
  if (!/^\d{1,3}$/.test(t)) return null;
  return parseInt(t, 10);
}

// La plage après le changement d'une borne : la valeur est ramenée entre 1 et 100, et l'autre borne suit si elles se croisent.
// `which` : "min" ou "max" (la borne qu'on vient de changer). Un texte qui n'est pas un nombre ne change rien.
export function setBound(range, which, text) {
  const v = parseValue(text);
  if (v === null) return { min: range.min, max: range.max };
  const x = clampValue(v);
  if (which === "min") return { min: x, max: Math.max(x, range.max) };
  return { min: Math.min(x, range.min), max: x };
}

// Le tirage : `count` numéros différents entre `min` et `max` (compris), dans l'ordre où ils sortent.
// Mélange de Fisher-Yates arrêté après `count` places : chaque numéro et chaque ordre sont équiprobables.
export function drawNumbers(min, max, count, source) {
  const lo = clampValue(Math.min(min, max));
  const hi = clampValue(Math.max(min, max));
  const size = rangeSize(lo, hi);
  const k = effectiveCount(count, lo, hi);
  const pool = Array.from({ length: size }, (_, i) => lo + i);
  for (let i = 0; i < k; i++) {
    const j = i + randomInt(size - i, source);
    const t = pool[i];
    pool[i] = pool[j];
    pool[j] = t;
  }
  return pool.slice(0, k);
}

// L'ordre d'affichage : croissant, ou l'ordre du tirage.
export const orderNumbers = (drawn, ascending) => (ascending ? [...drawn].sort((a, b) => a - b) : [...drawn]);

// Le calendrier de l'animation : à quel moment (en ms) chaque boule s'arrête, de gauche à droite, et la fin.
export function drawPlan(n, rand = Math.random) {
  const stops = Array.from({ length: n }, (_, i) => Math.round(DRAW_FIRST_STOP_MS + i * DRAW_STEP_MS + rand() * 100));
  return { stops, end: Math.max(...stops) + 450 };
}
