// ============================================================
// Roue de BibaPlay (flèche ou bouteille qui tourne pour désigner quelqu'un autour du téléphone).
// Le tirage : l'angle où le pointeur s'arrête est tiré au hasard, uniformément sur le cercle (32 bits du générateur
// sécurisé du système, crypto.getRandomValues ; repli Math.random). Il ne dépend ni de l'angle de départ ni des tirages
// d'avant : chaque direction a exactement la même chance. Le résultat est décidé AVANT l'animation, qui tourne
// plusieurs tours puis ralentit pour s'arrêter sur cet angle.
// ============================================================

export const POINTERS = [
  { id: "fleche", label: "Flèche" },
  { id: "bouteille", label: "Bouteille" },
];
export const DEFAULT_POINTER = "fleche";
export const SPIN_DURATION_MS = 6000;
const KEY = "bibamus.spinnerPointer.v1";

// Le nombre de joueurs (Mehdi, 2026-12-29, 17:27 : « une option qui divise le cercle en X part selon le nombre de joueur. Comme ça, chaque joueur à sa portion »).
// 0 = pas de division (tout le cercle), sinon de 2 à MAX_PLAYERS portions égales. Une portion est centrée sur le bas du cercle (le côté de celui qui tient
// le téléphone), les autres suivent dans le sens des aiguilles d'une montre : à 2 joueurs, le haut et le bas ; à 4, les quatre côtés.
export const MAX_PLAYERS = 12;
export const SECTOR_MARGIN = 0.1; // la part de la portion laissée libre près de chaque trait : le pointeur ne s'arrête jamais sur un trait
export const nextPlayers = (n) => (n < 2 ? 2 : Math.min(MAX_PLAYERS, n + 1));
export const prevPlayers = (n) => (n <= 2 ? 0 : n - 1);
export const sectorCenter = (k, players) => (180 + k * (360 / players)) % 360;
export function sectorOf(angle, players) {
  const s = 360 / players;
  const a = (((angle - 180 + s / 2) % 360) + 360) % 360;
  return Math.min(players - 1, Math.floor(a / s));
}

// Un nombre au hasard dans [0, 1), uniforme (granularité de 2^-32).
export function randomFraction() {
  const c = typeof globalThis !== "undefined" ? globalThis.crypto : undefined;
  if (c && typeof c.getRandomValues === "function") {
    const a = new Uint32Array(1);
    c.getRandomValues(a);
    return a[0] / 4294967296;
  }
  return Math.random();
}

// Le plan d'un lancer, depuis l'angle actuel du pointeur (en degrés, sans limite : il grandit à chaque lancer).
//  - `target` : l'angle d'arrêt, entre 0 et 360, tiré au hasard (le seul vrai tirage). Sans division (players = 0) : uniforme sur tout le cercle.
//    Avec `players` portions : on tire d'abord la portion, uniformément (chaque joueur a exactement 1 chance sur `players`), puis un angle uniforme
//    dans cette portion, à l'écart des traits (SECTOR_MARGIN) pour que le résultat ne soit jamais ambigu ;
//  - `sector` : le numéro de la portion désignée (0 pour celle du bas, puis dans le sens des aiguilles d'une montre), ou null sans division ;
//  - `to` : l'angle à atteindre (toujours plus grand que `from`, avec 4 à 7 tours pleins en plus du reste du cercle) ;
//  - `duration` : la durée en millisecondes, toujours 6 secondes (Mehdi, 2026-12-29, 17:12 : « tu peux mettre 6 secondes (+ de suspens) »).
export function spinPlan(from, players = 0) {
  let target;
  let sector = null;
  if (players >= 2) {
    const s = 360 / players;
    sector = Math.min(players - 1, Math.floor(randomFraction() * players));
    const offset = (randomFraction() * 2 - 1) * s * (0.5 - SECTOR_MARGIN);
    target = (((sectorCenter(sector, players) + offset) % 360) + 360) % 360;
  } else {
    target = randomFraction() * 360;
  }
  const fromMod = ((from % 360) + 360) % 360;
  const rest = (target - fromMod + 360) % 360;
  const turns = 4 + Math.floor(randomFraction() * 4);
  const to = from + turns * 360 + rest;
  const duration = SPIN_DURATION_MS;
  return { target, sector, to, turns, duration };
}

export function getPointer() {
  try {
    const v = localStorage.getItem(KEY);
    return POINTERS.some((p) => p.id === v) ? v : DEFAULT_POINTER;
  } catch (e) {
    return DEFAULT_POINTER;
  }
}

export function setPointer(id) {
  if (!POINTERS.some((p) => p.id === id)) return;
  try {
    localStorage.setItem(KEY, id);
  } catch (e) {
    /* stockage indisponible : le choix vaut seulement pour cette visite */
  }
}
