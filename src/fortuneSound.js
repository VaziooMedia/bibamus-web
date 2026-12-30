// ============================================================
// The Fortune Wheel (BibaPlay) : le bruit de la roue qui tourne, fabriqué à la volée avec Web Audio (aucun fichier son), sur le même principe que le bruit des dés (diceSound.js).
// Un « tic » chaque fois qu'un trait entre deux tranches passe sous le pointeur (la languette qui claque contre les picots) : les tics sont rapprochés au début, quand la roue va vite,
// puis de plus en plus espacés et de plus en plus nets jusqu'à l'arrêt ; le dernier est plus appuyé. Les instants des tics viennent de fortuneWheel.js (spinTickTimes), calculés sur
// la même courbe que l'animation de la roue : le son suit exactement ce qu'on voit. Le son ne bloque jamais le lancer : toute erreur est ignorée.
// Le réglage Son activé / coupé est gardé sur l'appareil, séparément de celui des dés.
// ============================================================

export const FORTUNE_SOUND_KEY = "bibamus.fortuneSound.v1";
export function getFortuneSound() {
  try {
    return localStorage.getItem(FORTUNE_SOUND_KEY) !== "off"; // activé par défaut
  } catch {
    return true;
  }
}
export function setFortuneSound(on) {
  try {
    localStorage.setItem(FORTUNE_SOUND_KEY, on ? "on" : "off");
  } catch {
    /* stockage bloqué : le réglage ne sera pas gardé, sans conséquence */
  }
}

// Deux tics ne sont jamais plus proches que cela (en secondes) : quand une roue de beaucoup de tranches va très vite, on n'en garde qu'une partie plutôt que d'en faire un bourdonnement.
export const MIN_TICK_GAP = 0.024;

const noiseCache = new WeakMap();

// Un bruit blanc court, partagé par tous les tics d'un même contexte audio.
function noiseBuffer(ctx) {
  let b = noiseCache.get(ctx);
  if (!b) {
    const len = Math.floor(ctx.sampleRate * 0.1);
    b = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    noiseCache.set(ctx, b);
  }
  return b;
}

// Un tic : un souffle filtré très court (la languette qui claque) et un petit « toc » qui retombe. `final` : le dernier tic, plus long et plus grave.
function tick(ctx, dest, noise, t, amp, rand, final) {
  const src = ctx.createBufferSource();
  src.buffer = noise;
  src.playbackRate.value = 0.9 + rand() * 0.4;
  const bp = ctx.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.value = final ? 1500 + rand() * 500 : 2600 + rand() * 1800;
  bp.Q.value = 1.1 + rand() * 0.8;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(amp, t + 0.0012);
  g.gain.exponentialRampToValueAtTime(0.0008, t + (final ? 0.075 : 0.02) + rand() * 0.008);
  src.connect(bp);
  bp.connect(g);
  g.connect(dest);
  src.start(t, rand() * 0.02);
  src.stop(t + 0.1);
  const osc = ctx.createOscillator();
  osc.type = "sine";
  osc.frequency.setValueAtTime((final ? 330 : 620) + rand() * 120, t);
  osc.frequency.exponentialRampToValueAtTime(final ? 150 : 360, t + (final ? 0.08 : 0.025));
  const og = ctx.createGain();
  og.gain.setValueAtTime(0.0001, t);
  og.gain.linearRampToValueAtTime(amp * (final ? 0.8 : 0.3), t + 0.002);
  og.gain.exponentialRampToValueAtTime(0.0008, t + (final ? 0.1 : 0.03));
  osc.connect(og);
  og.connect(dest);
  osc.start(t);
  osc.stop(t + 0.11);
}

// Programme les tics d'un lancer : `tickTimesMs` = les instants (en millisecondes depuis le début de la rotation) où un trait passe sous le pointeur, dans l'ordre.
// Le même code sert au son réel et aux essais hors ligne. Retourne { ticks, end } : le nombre de tics programmés (après éclaircissement) et l'instant (en secondes du contexte) du dernier.
export function scheduleSpin(ctx, dest, t0, tickTimesMs, rand = Math.random) {
  const times = (Array.isArray(tickTimesMs) ? tickTimesMs : []).filter((x) => Number.isFinite(x) && x >= 0).sort((a, b) => a - b);
  if (times.length === 0) return { ticks: 0, end: t0 };
  const noise = noiseBuffer(ctx);
  // éclaircir : au moins MIN_TICK_GAP entre deux tics gardés ; le dernier tic de la roue est toujours là (il remplace le dernier gardé s'il était trop proche)
  const kept = [];
  let last = -Infinity;
  times.forEach((ms) => {
    const s = ms / 1000;
    if (s - last >= MIN_TICK_GAP) {
      kept.push(s);
      last = s;
    }
  });
  kept[kept.length - 1] = times[times.length - 1] / 1000;
  kept.forEach((s, i) => {
    const gap = i === 0 ? 0.03 : s - kept[i - 1];
    const isLast = i === kept.length - 1;
    // plus la roue ralentit (écart grand), plus le tic est net ; les tics rapides restent discrets
    const amp = (0.3 + 0.5 * Math.min(1, gap / 0.22)) * (0.85 + 0.3 * rand()) * (isLast ? 1.25 : 1);
    tick(ctx, dest, noise, t0 + s, amp, rand, isLast);
  });
  return { ticks: kept.length, end: t0 + kept[kept.length - 1] };
}

let live = null;
let current = null; // le volume du lancer en cours : le couper fait taire d'un coup tous les tics qui restent à venir

// Fait taire le lancer en cours (on coupe le son, on quitte l'écran, on relance) : les tics déjà programmés ne sonnent plus.
export function stopSpin() {
  if (!current) return;
  const g = current;
  current = null;
  try {
    g.gain.cancelScheduledValues(0);
    g.gain.value = 0;
    g.disconnect();
  } catch {
    /* rien à faire */
  }
}

// Joue le bruit d'un lancer (appelé dans le geste de la personne, comme l'exigent iPhone et Safari). Retourne vrai si le son est parti.
export function playSpin(tickTimesMs) {
  try {
    const AC = typeof window !== "undefined" ? window.AudioContext || window.webkitAudioContext : null;
    if (!AC) return false;
    if (!live) {
      const ctx = new AC();
      const comp = ctx.createDynamicsCompressor();
      const master = ctx.createGain();
      master.gain.value = 1;
      master.connect(comp);
      comp.connect(ctx.destination);
      live = { ctx, master };
    }
    const { ctx, master } = live;
    if (ctx.state === "suspended" && typeof ctx.resume === "function") ctx.resume().catch(() => {});
    stopSpin();
    const spinGain = ctx.createGain();
    spinGain.gain.value = 1;
    spinGain.connect(master);
    current = spinGain;
    scheduleSpin(ctx, spinGain, ctx.currentTime + 0.03, tickTimesMs);
    return true;
  } catch {
    return false;
  }
}
