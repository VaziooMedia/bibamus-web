// ============================================================
// The Checkers Game : le bruitage. Des sons de bois synthétisés avec l'API Web Audio (aucun fichier à charger), pensés pour ressembler à un vrai jeu de dames :
// - un pion qu'on déplace : le frottement du pion qui glisse sur le damier, puis le « toc » sec quand il se pose ;
// - une prise : le glissement, un toc plus lourd, puis deux petits « tic » (le pion pris qu'on retire du damier) ;
// - une dame : deux petits claquements rapprochés (on pose un second pion par-dessus) ;
// - la fin de la partie : deux coups sourds et discrets sur le bois (même son pour une victoire, une défaite ou une nulle).
// Un choc n'est jamais une note : c'est un bref claquement de bruit qui fait résonner quelques fréquences du bois, chacune s'éteignant à son rythme, sans hauteur nette. Chaque choc varie un peu (fréquences, force, instant des « tic »), comme deux vrais coups ne sont jamais identiques.
// L'appareil n'autorise le son qu'après un geste de la personne : `unlockSound()` se lance à chaque toucher (voir CheckersScreen) et prépare le son.
// Sur iPhone, l'interrupteur « sonnerie / silence » coupe aussi ces sons.
// ============================================================

export const SOUND_KINDS = ["move", "capture", "king", "end"];

let ctx = null;
let master = null;
let noise = null; // un bruit de fond prêt à l'emploi (une seconde, qu'on rejoue en boucle)
let white = null; // un bruit blanc très court : l'étincelle qui fait résonner le bois
let strike = null; // une impulsion brève et toujours la même : le coup qui fait résonner le bois

function context() {
  if (ctx) return ctx;
  try {
    const AC = typeof window !== "undefined" ? window.AudioContext || window.webkitAudioContext : null;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.9;
    master.connect(ctx.destination);
  } catch {
    ctx = null;
  }
  return ctx;
}

// À appeler pendant un geste (toucher, touche) : crée le son si besoin, le réveille, et joue un silence d'un échantillon (c'est ce qui débloque le son sur iPhone).
export function unlockSound() {
  if (ctx && ctx.state === "running") return; // déjà prêt
  const c = context();
  if (!c) return;
  try {
    if (c.state === "suspended") c.resume();
    const src = c.createBufferSource();
    src.buffer = c.createBuffer(1, 1, 22050);
    src.connect(c.destination);
    src.start(0);
  } catch {
    /* sans importance */
  }
}

// Un bruit « brun » (grave et rond, comme un frottement sourd) mélangé à un peu de bruit blanc (le grain du bois).
function noiseFor(c) {
  if (noise && noise.sampleRate === c.sampleRate) return noise;
  const n = Math.max(1, Math.floor(c.sampleRate));
  const buf = c.createBuffer(1, n, c.sampleRate);
  const data = buf.getChannelData(0);
  let brown = 0;
  for (let i = 0; i < n; i++) {
    const white = Math.random() * 2 - 1;
    brown = (brown + 0.04 * white) / 1.04;
    data[i] = brown * 3.2 + white * 0.25;
  }
  noise = buf;
  return buf;
}

function whiteFor(c) {
  if (white && white.sampleRate === c.sampleRate) return white;
  const n = Math.max(1, Math.floor(c.sampleRate * 0.25));
  const buf = c.createBuffer(1, n, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < n; i++) data[i] = Math.random() * 2 - 1;
  white = buf;
  return buf;
}

function strikeFor(c) {
  if (strike && strike.sampleRate === c.sampleRate) return strike;
  const n = Math.max(2, Math.round(c.sampleRate * 0.0005)); // une demi-milliseconde
  const buf = c.createBuffer(1, n, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < n; i++) data[i] = Math.sin((Math.PI * i) / (n - 1));
  strike = buf;
  return buf;
}

// Le glissement d'un pion sur le bois : un frottement (bruit filtré) qui monte puis retombe comme la vitesse du pion, avec un grain irrégulier.
function slide(c, dest, t, dur, gain) {
  const src = c.createBufferSource();
  src.buffer = noiseFor(c);
  src.loop = true;
  const hp = c.createBiquadFilter();
  hp.type = "highpass";
  hp.frequency.value = 130;
  const lp = c.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.setValueAtTime(650, t);
  lp.frequency.linearRampToValueAtTime(1500, t + dur * 0.45);
  lp.frequency.linearRampToValueAtTime(800, t + dur);
  const grain = c.createGain(); // le grain : le niveau vacille un peu, à deux vitesses qui ne tombent jamais ensemble
  grain.gain.value = 0.7;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(gain, t + dur * 0.35);
  g.gain.linearRampToValueAtTime(gain * 0.65, t + dur * 0.8);
  g.gain.linearRampToValueAtTime(0.0001, t + dur);
  for (const f of [37, 59]) {
    const lfo = c.createOscillator();
    const depth = c.createGain();
    lfo.frequency.setValueAtTime(f, t);
    depth.gain.value = 0.14;
    lfo.connect(depth);
    depth.connect(grain.gain);
    lfo.start(t);
    lfo.stop(t + dur + 0.02);
  }
  src.connect(hp);
  hp.connect(lp);
  lp.connect(grain);
  grain.connect(g);
  g.connect(dest);
  src.start(t, Math.random() * 0.5);
  src.stop(t + dur + 0.02);
}

// Les résonances d'un choc sur le bois : [rapport à la fréquence de base, finesse (plus elle est grande, plus le son dure), niveau]. Les rapports ne sont pas ceux d'une note (1, 2, 3…) : c'est ce qui sonne « bois » et non « synthé ».
const MODES = [
  [0.32, 4, 1.0], // le creux du damier : grave, éteint presque tout de suite
  [1, 26, 0.9],
  [2.31, 32, 0.6],
  [4.12, 40, 0.38],
];
const MODE_GAIN = 6.6; // les filtres étroits laissent passer peu d'énergie : on rattrape (réglé à l'essai hors ligne)
const SNAP_GAIN = 1.6;

// Un choc : une impulsion très brève fait résonner les quatre fréquences ci-dessus (toujours avec la même force : le volume ne varie pas au hasard), plus un petit « tac » de bruit aigu sur l'attaque.
// `base` : la fréquence de la résonance principale (plus haut = un objet plus petit, plus dur) ; `gain` : la force ; `snap` : la part de claquement aigu (0 : un coup sourd).
function tap(c, dest, t, { gain = 0.6, base = 520, snap = 0.5 } = {}) {
  const vary = (spread) => 1 + (Math.random() - 0.5) * spread; // deux chocs ne sont jamais tout à fait pareils
  const force = gain * vary(0.12);
  const hit = c.createBufferSource();
  hit.buffer = strikeFor(c);
  for (const [ratio, q, level] of MODES) {
    const bp = c.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = base * ratio * vary(0.07);
    bp.Q.value = q;
    const g = c.createGain();
    g.gain.value = force * level * MODE_GAIN;
    hit.connect(bp);
    bp.connect(g);
    g.connect(dest);
  }
  hit.start(t);
  if (snap > 0) {
    const src = c.createBufferSource();
    src.buffer = whiteFor(c);
    const env = c.createGain();
    env.gain.setValueAtTime(1, t);
    env.gain.exponentialRampToValueAtTime(0.0001, t + 0.004);
    const hp = c.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 2200;
    const g = c.createGain();
    g.gain.value = force * snap * SNAP_GAIN * vary(0.3);
    src.connect(env);
    env.connect(hp);
    hp.connect(g);
    g.connect(dest);
    src.start(t, Math.random() * 0.15);
    src.stop(t + 0.03);
  }
}

// Dessine un son sur `dest` à l'instant `t` (exporté pour les essais, qui le font tourner hors ligne).
// `opts.slide` : la durée du glissement en secondes avant le toc (0 : le pion est déjà posé, juste le toc) ; 0,2 s par défaut, la durée du déplacement à l'écran.
export function synth(c, dest, kind, t = 0, opts = {}) {
  const sl = opts.slide === undefined ? 0.2 : Math.max(0, opts.slide);
  const late = () => (Math.random() - 0.5) * 0.02; // les petits « tic » ne tombent jamais exactement à la même seconde
  switch (kind) {
    case "move":
      if (sl > 0.02) slide(c, dest, t, sl, 0.22);
      tap(c, dest, t + sl, { gain: 0.6, base: 520, snap: 0.5 });
      break;
    case "capture":
      if (sl > 0.02) slide(c, dest, t, sl, 0.24);
      tap(c, dest, t + sl, { gain: 0.65, base: 450, snap: 0.6 });
      tap(c, dest, t + sl + 0.11 + late(), { gain: 0.3, base: 1250, snap: 0.5 }); // le pion pris qu'on retire : plus petit, plus aigu
      tap(c, dest, t + sl + 0.18 + late(), { gain: 0.24, base: 1100, snap: 0.5 });
      break;
    case "king":
      tap(c, dest, t, { gain: 0.5, base: 700, snap: 0.5 }); // un pion posé sur un autre : plastique contre plastique, plus sec
      tap(c, dest, t + 0.09 + late(), { gain: 0.45, base: 780, snap: 0.5 });
      break;
    case "end":
      tap(c, dest, t, { gain: 1.3, base: 300, snap: 0 }); // deux coups sourds, comme du poing sur la table (assez haut pour qu'un petit haut-parleur les rende)
      tap(c, dest, t + 0.26 + late(), { gain: 1.1, base: 280, snap: 0 });
      break;
    default:
  }
}

export function playSound(kind, opts) {
  const c = context();
  if (!c || !SOUND_KINDS.includes(kind)) return;
  try {
    if (c.state === "suspended") c.resume();
    synth(c, master, kind, c.currentTime + 0.005, opts);
  } catch {
    /* un son qui échoue ne gêne jamais la partie */
  }
}
