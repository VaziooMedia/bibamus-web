// ============================================================
// The Dice Roll (BibaPlay) : le bruit des dés qui roulent, fabriqué à la volée avec Web Audio (aucun fichier son).
// Chaque dé donne une série de petits claquements de plus en plus espacés (comme un dé qui ralentit), puis un dernier
// claquement plus sourd à l'instant où il s'arrête. Plusieurs dés : leurs séries se superposent, un peu décalées.
// Le son suit exactement la durée de rotation de chaque dé (voir dice.js) et ne bloque jamais le lancer : toute erreur est ignorée.
// ============================================================

const noiseCache = new WeakMap();

// Un bruit blanc court, partagé par tous les claquements d'un même contexte audio.
function noiseBuffer(ctx) {
  let b = noiseCache.get(ctx);
  if (!b) {
    const len = Math.floor(ctx.sampleRate * 0.12);
    b = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    noiseCache.set(ctx, b);
  }
  return b;
}

// Un claquement de plastique sur une table : un souffle filtré très court et un petit « toc » grave qui retombe.
function click(ctx, dest, noise, t, amp, rand, final) {
  const src = ctx.createBufferSource();
  src.buffer = noise;
  src.playbackRate.value = 0.8 + rand() * 0.6;
  const bp = ctx.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.value = final ? 900 + rand() * 500 : 1600 + rand() * 3200;
  bp.Q.value = 0.9 + rand();
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(amp, t + 0.0015);
  g.gain.exponentialRampToValueAtTime(0.0008, t + (final ? 0.07 : 0.035) + rand() * 0.03);
  src.connect(bp);
  bp.connect(g);
  g.connect(dest);
  src.start(t, rand() * 0.04);
  src.stop(t + 0.12);
  const osc = ctx.createOscillator();
  osc.type = "sine";
  osc.frequency.setValueAtTime((final ? 190 : 260) + rand() * 120, t);
  osc.frequency.exponentialRampToValueAtTime(final ? 85 : 120, t + 0.05);
  const og = ctx.createGain();
  og.gain.setValueAtTime(0.0001, t);
  og.gain.linearRampToValueAtTime(amp * (final ? 0.9 : 0.5), t + 0.002);
  og.gain.exponentialRampToValueAtTime(0.0008, t + (final ? 0.09 : 0.05));
  osc.connect(og);
  og.connect(dest);
  osc.start(t);
  osc.stop(t + 0.1);
}

// Les claquements d'UN dé qui roule pendant `dur` secondes à partir de `t0` : de plus en plus espacés et de plus en plus faibles.
// Retourne le nombre de claquements (le dernier, plus sourd, tombe à la fin de la rotation).
function scheduleDie(ctx, dest, noise, t0, dur, scale, rand) {
  const end = t0 + dur;
  let t = t0 + 0.02;
  let gap = 0.028 + rand() * 0.012;
  let n = 0;
  while (t < end - 0.07) {
    const p = (t - t0) / dur;
    click(ctx, dest, noise, t, scale * (0.9 - 0.55 * p) * (0.6 + 0.4 * rand()), rand, false);
    n++;
    t += gap;
    gap *= 1.15 + rand() * 0.08;
  }
  click(ctx, dest, noise, end - 0.03, scale * 0.6, rand, true);
  return n + 1;
}

// Programme le bruit d'un lancer : un dé par durée de `durationsMs`. Le même code sert au son réel et aux essais hors ligne.
// Retourne { clicks, end } : le nombre total de claquements et l'instant (en secondes du contexte) où le dernier s'arrête.
export function scheduleRoll(ctx, dest, t0, durationsMs, rand = Math.random) {
  const noise = noiseBuffer(ctx);
  const scale = 1 / Math.sqrt(Math.max(1, durationsMs.length));
  let clicks = 0;
  let end = t0;
  durationsMs.forEach((ms) => {
    const start = t0 + rand() * 0.04;
    clicks += scheduleDie(ctx, dest, noise, start, ms / 1000, scale, rand);
    end = Math.max(end, start + ms / 1000);
  });
  return { clicks, end };
}

let live = null;

// Joue le bruit d'un lancer (appelé dans le geste de l'utilisateur, comme l'exigent iPhone et Safari). Retourne vrai si le son est parti.
export function playRoll(durationsMs) {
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
    scheduleRoll(ctx, master, ctx.currentTime + 0.03, durationsMs);
    return true;
  } catch {
    return false;
  }
}
