// ============================================================
// The Checkers Game : le bruitage. Des sons de bois synthétisés avec l'API Web Audio (aucun fichier à charger), pensés pour ressembler à un vrai jeu de dames :
// - un pion qu'on déplace : le frottement du pion qui glisse sur le damier, puis le « toc » sec quand il se pose ;
// - une prise : le glissement, un toc plus lourd, puis deux petits « tic » (le pion pris qu'on retire du damier) ;
// - une dame : deux petits tocs rapprochés (on pose un second pion par-dessus) ;
// - la fin de la partie : deux coups sourds et discrets sur le bois (même son pour une victoire, une défaite ou une nulle).
// L'appareil n'autorise le son qu'après un geste de la personne : `unlockSound()` se lance à chaque toucher (voir CheckersScreen) et prépare le son.
// Sur iPhone, l'interrupteur « sonnerie / silence » coupe aussi ces sons.
// ============================================================

export const SOUND_KINDS = ["move", "capture", "king", "end"];

let ctx = null;
let master = null;
let noise = null; // un bruit de fond prêt à l'emploi (une seconde, qu'on rejoue en boucle)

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

// Un « toc » de bois : un claquement très bref, puis le creux du damier qui résonne un instant (une note grave et une plus aiguë qui s'éteignent vite).
function tap(c, dest, t, { gain = 0.6, body = 190, click = 0.4 } = {}) {
  const src = c.createBufferSource();
  src.buffer = noiseFor(c);
  const bp = c.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.value = 2400;
  bp.Q.value = 0.8;
  const ng = c.createGain();
  ng.gain.setValueAtTime(click, t);
  ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.012);
  src.connect(bp);
  bp.connect(ng);
  ng.connect(dest);
  src.start(t, Math.random() * 0.5);
  src.stop(t + 0.02);
  for (const [freq, level, decay] of [[body, gain, 0.075], [body * 3.2, gain * 0.35, 0.03]]) {
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq * 1.08, t);
    osc.frequency.exponentialRampToValueAtTime(freq, t + 0.02);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(level, t + 0.0015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    osc.connect(g);
    g.connect(dest);
    osc.start(t);
    osc.stop(t + decay + 0.02);
  }
}

// Dessine un son sur `dest` à l'instant `t` (exporté pour les essais, qui le font tourner hors ligne).
// `opts.slide` : la durée du glissement en secondes avant le toc (0 : le pion est déjà posé, juste le toc) ; 0,2 s par défaut, la durée du déplacement à l'écran.
export function synth(c, dest, kind, t = 0, opts = {}) {
  const sl = opts.slide === undefined ? 0.2 : Math.max(0, opts.slide);
  switch (kind) {
    case "move":
      if (sl > 0.02) slide(c, dest, t, sl, 0.22);
      tap(c, dest, t + sl, { gain: 0.6, body: 190, click: 0.4 });
      break;
    case "capture":
      if (sl > 0.02) slide(c, dest, t, sl, 0.24);
      tap(c, dest, t + sl, { gain: 0.7, body: 165, click: 0.5 });
      tap(c, dest, t + sl + 0.11, { gain: 0.22, body: 520, click: 0.3 });
      tap(c, dest, t + sl + 0.17, { gain: 0.18, body: 560, click: 0.25 });
      break;
    case "king":
      tap(c, dest, t, { gain: 0.45, body: 230, click: 0.3 });
      tap(c, dest, t + 0.08, { gain: 0.4, body: 250, click: 0.3 });
      break;
    case "end":
      tap(c, dest, t, { gain: 0.4, body: 140, click: 0.12 });
      tap(c, dest, t + 0.24, { gain: 0.34, body: 130, click: 0.1 });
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
