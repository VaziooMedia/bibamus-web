// ============================================================
// The Dice Roll (BibaPlay) : le tirage des dés à 6 faces, la mise en page des dés et les réglages gardés sur l'appareil.
// Chaque dé est tiré dans le navigateur, avec le générateur sécurisé du système (crypto.getRandomValues) quand il existe,
// sinon Math.random. Le tirage utilise un rejet sans biais : les 6 faces ont exactement la même chance.
// Le résultat est décidé AVANT l'animation : le dé tourne, puis s'arrête avec la face tirée vers l'avant.
// ============================================================

export const MIN_DICE = 1;
export const MAX_DICE = 9;
export const DEFAULT_DICE = 2;
export const ROLL_MIN_MS = 1700; // durée de la rotation d'un dé : entre 1,7 et 2,2 secondes, au hasard (chaque dé s'arrête à son moment)
export const ROLL_MAX_MS = 2200;
export const MAX_TILT = 10; // inclinaison finale d'un dé dans le plan de l'écran : entre -10° et +10°

// Un entier de 32 bits non signé au hasard.
function randomUint32() {
  const c = typeof globalThis !== "undefined" ? globalThis.crypto : undefined;
  if (c && typeof c.getRandomValues === "function") {
    const a = new Uint32Array(1);
    c.getRandomValues(a);
    return a[0];
  }
  return Math.floor(Math.random() * 4294967296) >>> 0;
}

// Un dé : un entier de 1 à 6, tous équiprobables. 2^32 n'est pas un multiple de 6 : on rejette les tirages
// de la dernière tranche incomplète (au plus 5 sur 4 294 967 296) pour qu'il n'y ait aucun biais.
const LIMIT = Math.floor(4294967296 / 6) * 6;
export function rollDie() {
  for (let i = 0; i < 64; i++) {
    const x = randomUint32();
    if (x < LIMIT) return (x % 6) + 1;
  }
  return Math.floor(Math.random() * 6) + 1; // jamais atteint en pratique
}

export function rollDice(n) {
  return Array.from({ length: clampDice(n) }, () => rollDie());
}

export const totalOf = (values) => values.reduce((s, v) => s + v, 0);

export function clampDice(n) {
  const k = Math.floor(Number(n));
  if (!Number.isFinite(k)) return DEFAULT_DICE;
  return Math.min(MAX_DICE, Math.max(MIN_DICE, k));
}
export const nextDice = (n) => Math.min(MAX_DICE, n + 1);
export const prevDice = (n) => Math.max(MIN_DICE, n - 1);

// ---------- la mise en page des dés ----------

// Un dé incliné de MAX_TILT° occupe, dans sa case, (cos + sin) fois son côté : le dé est dessiné assez petit pour que, même penché,
// il reste dans sa case (les dés ne se touchent jamais et ne dépassent jamais des marges).
const TILT_FIT = Math.cos((MAX_TILT * Math.PI) / 180) + Math.sin((MAX_TILT * Math.PI) / 180);
// La grille de dés : on essaie de 1 à 5 colonnes. On calcule la taille des dés pour chacune, puis on garde la grille LA PLUS LARGE (le plus de
// colonnes) dont les dés ne sont pas plus de 15 % plus petits que les plus grands possibles : les dés restent côte à côte plutôt qu'empilés,
// sans perdre de taille. Les lignes se remplissent de gauche à droite et la dernière ligne, si elle est incomplète, est centrée.
// Exemples sur une zone de 350 × 400 : 1 dé seul, 2 côte à côte, 3 en 2 + 1, 4 en 2 × 2, 5 en 3 + 2, 6 en 3 + 3, 7 en 3 + 3 + 1, 8 en 3 + 3 + 2, 9 en 3 × 3.
export const WIDE_TOLERANCE = 0.85;
export function diceLayout(n, w, h, gap = 14, maxSize = 200) {
  const k = clampDice(n);
  const all = [];
  for (let cols = 1; cols <= Math.min(k, 5); cols++) {
    const rows = Math.ceil(k / cols);
    const cell = Math.max(0, Math.floor(Math.min((w - (cols - 1) * gap) / cols, (h - (rows - 1) * gap) / rows))); // la case de chaque dé
    const size = Math.max(0, Math.floor(Math.min(maxSize, cell / TILT_FIT))); // le côté du dé dessiné, au centre de sa case
    all.push({ cols, rows, cell, size, waste: cols * rows - k });
  }
  const top = Math.max(...all.map((c) => c.size));
  const pick = all
    .filter((c) => c.size >= top * WIDE_TOLERANCE)
    .sort((a, b) => b.cols - a.cols || a.waste - b.waste)[0];
  const lines = Array.from({ length: pick.rows }, (_, r) => Math.min(pick.cols, k - r * pick.cols)); // nombre de dés par ligne
  return { cols: pick.cols, rows: pick.rows, cell: pick.cell, size: pick.size, gap, lines };
}

// ---------- les faces, les points et l'orientation du cube ----------

// Les points de chaque face, sur un carré de 100 (marges : 27 et 73 ; centre : 50).
const L = 27;
const M = 50;
const R = 73;
export const PIPS = {
  1: [[M, M]],
  2: [[L, L], [R, R]],
  3: [[L, L], [M, M], [R, R]],
  4: [[L, L], [R, L], [L, R], [R, R]],
  5: [[L, L], [R, L], [M, M], [L, R], [R, R]],
  6: [[L, L], [R, L], [L, M], [R, M], [L, R], [R, R]],
};

// Où se trouve chaque face sur le cube : 1 devant, 2 à droite, 3 dessus, 4 dessous, 5 à gauche, 6 derrière
// (deux faces opposées font toujours 7 ; 1, 2, 3 tournent à l'envers des aiguilles d'une montre autour d'un coin, comme un dé du commerce).
export const FACE_PLACE = {
  1: "",
  2: "rotateY(90deg)",
  3: "rotateX(90deg)",
  4: "rotateX(-90deg)",
  5: "rotateY(-90deg)",
  6: "rotateY(180deg)",
};
// Les angles [rotateX, rotateY], en degrés, qui amènent la face v vers l'avant du cube.
export const FACE_FRONT = { 1: [0, 0], 2: [0, -90], 3: [-90, 0], 4: [90, 0], 5: [0, 90], 6: [0, 180] };

// La rotation d'un dé : { rx, ry, rz } en degrés, appliquée dans cet ordre : rotateZ(rz) rotateX(rx) rotateY(ry)
// (rz tourne dans le plan de l'écran, au-dessus des deux autres).
export const rotCss = (r) => `rotateZ(${r.rz}deg) rotateX(${r.rx}deg) rotateY(${r.ry}deg)`;
export const restRot = (value, tilt = 0) => ({ rx: FACE_FRONT[value][0], ry: FACE_FRONT[value][1], rz: tilt });

// Le plus petit angle plus grand (sens +) ou plus petit (sens -) que `cur` d'au moins `turns` tours, et égal à `target` modulo 360.
function angleTo(cur, target, turns, dir) {
  if (dir >= 0) return target + Math.ceil((cur + 360 * turns - target) / 360) * 360;
  return target - Math.ceil((target - (cur - 360 * turns)) / 360) * 360;
}

// Le plan de lancer d'UN dé qui part de la rotation `from` et doit finir avec la face `value` vers l'avant.
// Seul l'aspect (nombre de tours, sens, inclinaison, durée) est au hasard ici : la face est déjà décidée.
export function rollPlan(from, value, rand = Math.random) {
  const [tx, ty] = FACE_FRONT[value];
  const dx = rand() < 0.5 ? 1 : -1;
  const dy = rand() < 0.5 ? 1 : -1;
  const tilt = (rand() * 2 - 1) * MAX_TILT;
  const spinZ = rand() < 0.5 ? 0 : 1;
  const dz = rand() < 0.5 ? 1 : -1;
  const to = {
    rx: angleTo(from.rx, tx, 2 + Math.floor(rand() * 2), dx),
    ry: angleTo(from.ry, ty, 2 + Math.floor(rand() * 2), dy),
    rz: tilt + 360 * spinZ * dz,
  };
  return { value, to, tilt, duration: Math.round(ROLL_MIN_MS + rand() * (ROLL_MAX_MS - ROLL_MIN_MS)) };
}

// ---------- les réglages gardés sur l'appareil : le son ----------

// Son activé ou coupé. Le nombre de dés, lui, n'est pas gardé : il repart à 2 à chaque ouverture.
export const SOUND_KEY = "bibamus.diceSound.v1";
export function getSound() {
  try {
    return localStorage.getItem(SOUND_KEY) !== "off"; // activé par défaut
  } catch {
    return true;
  }
}
export function setSound(on) {
  try {
    localStorage.setItem(SOUND_KEY, on ? "on" : "off");
  } catch {
    /* stockage bloqué : le réglage ne sera pas gardé, sans conséquence */
  }
}
