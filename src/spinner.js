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
//  - `target` : l'angle d'arrêt, entre 0 et 360, tiré au hasard (le seul vrai tirage) ;
//  - `to` : l'angle à atteindre (toujours plus grand que `from`, avec 4 à 7 tours pleins en plus du reste du cercle) ;
//  - `duration` : la durée en millisecondes, toujours 6 secondes (Mehdi, 2026-12-29, 17:12 : « tu peux mettre 6 secondes (+ de suspens) »).
export function spinPlan(from) {
  const target = randomFraction() * 360;
  const fromMod = ((from % 360) + 360) % 360;
  const rest = (target - fromMod + 360) % 360;
  const turns = 4 + Math.floor(randomFraction() * 4);
  const to = from + turns * 360 + rest;
  const duration = SPIN_DURATION_MS;
  return { target, to, turns, duration };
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
