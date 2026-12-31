// ============================================================
// The Checkers Game : le bruitage. De petits sons synthétisés avec l'API Web Audio (aucun fichier à charger) :
// la pose d'un pion (un « toc » de bois), la prise (un toc plus grave suivi d'un second plus léger), la promotion en dame (deux notes qui montent),
// la fin de partie (victoire : une petite montée ; défaite : une petite descente ; nulle : deux notes égales).
// L'appareil n'autorise le son qu'après un geste de la personne : `unlockSound()` se lance à chaque toucher (voir CheckersScreen) et prépare le son.
// Sur iPhone, l'interrupteur « sonnerie / silence » coupe aussi ces sons.
// ============================================================

export const SOUND_KINDS = ["move", "capture", "king", "win", "lose", "draw"];

let ctx = null;
let master = null;

function context() {
  if (ctx) return ctx;
  try {
    const AC = typeof window !== "undefined" ? window.AudioContext || window.webkitAudioContext : null;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.8;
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

// Un « toc » : un corps grave dont la hauteur descend vite, plus un petit claquement de bruit filtré.
function tock(c, dest, t, { from, to, dur, gain, click }) {
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(from, t);
  osc.frequency.exponentialRampToValueAtTime(to, t + 0.035);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.003);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g);
  g.connect(dest);
  osc.start(t);
  osc.stop(t + dur + 0.02);

  const n = Math.max(1, Math.floor(c.sampleRate * 0.03));
  const buf = c.createBuffer(1, n, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < n; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const noise = c.createBufferSource();
  noise.buffer = buf;
  const filter = c.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = 2200;
  filter.Q.value = 0.9;
  const ng = c.createGain();
  ng.gain.setValueAtTime(click, t);
  ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
  noise.connect(filter);
  filter.connect(ng);
  ng.connect(dest);
  noise.start(t);
}

// Une note douce (triangle) qui s'éteint.
function note(c, dest, t, freq, dur, gain) {
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g);
  g.connect(dest);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

// Dessine un son sur `dest` à l'instant `t` (exporté pour les essais, qui le font tourner hors ligne).
export function synth(c, dest, kind, t = 0) {
  switch (kind) {
    case "move":
      tock(c, dest, t, { from: 340, to: 170, dur: 0.17, gain: 0.55, click: 0.3 });
      break;
    case "capture":
      tock(c, dest, t, { from: 260, to: 120, dur: 0.2, gain: 0.7, click: 0.5 });
      tock(c, dest, t + 0.08, { from: 420, to: 210, dur: 0.12, gain: 0.35, click: 0.25 });
      break;
    case "king":
      note(c, dest, t, 523.25, 0.16, 0.26);
      note(c, dest, t + 0.09, 783.99, 0.22, 0.26);
      break;
    case "win":
      [523.25, 659.25, 783.99].forEach((f, i) => note(c, dest, t + i * 0.11, f, 0.18, 0.26));
      note(c, dest, t + 0.33, 1046.5, 0.4, 0.26);
      break;
    case "lose":
      [392, 329.63].forEach((f, i) => note(c, dest, t + i * 0.16, f, 0.22, 0.28));
      note(c, dest, t + 0.32, 261.63, 0.45, 0.28);
      break;
    case "draw":
      note(c, dest, t, 440, 0.18, 0.24);
      note(c, dest, t + 0.2, 440, 0.3, 0.2);
      break;
    default:
  }
}

export function playSound(kind) {
  const c = context();
  if (!c || !SOUND_KINDS.includes(kind)) return;
  try {
    if (c.state === "suspended") c.resume();
    synth(c, master, kind, c.currentTime + 0.005);
  } catch {
    /* un son qui échoue ne gêne jamais la partie */
  }
}
