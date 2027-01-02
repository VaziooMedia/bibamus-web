// The Pinball Game (BibaPlay et BarLife) : la bille, les batteurs et les points, sans dessin (Mehdi, 2027-01-02 ; docs/BIBAPLAY.md). Écrans : PinballPlay.jsx, ThePinballGame.jsx, PinballOnline.jsx ; dessin : pinballArt.js.
// Mesures du dessin (le plateau fait 366 de large et 620 de haut), temps en secondes. Le couloir du lanceur est à droite. Une partie (`newGame`) n'est faite que de nombres et de listes : elle se garde telle quelle sur l'appareil.
export const STEP = 1 / 2000, BR = 7.5, BALLS = 3;
const G = 620, SAVE = 9; // SAVE : secondes où une bille perdue juste après le lancer est rendue
export const ARCH = { x: 183, y: 183, r: 175 };
export const MID = 171; // le milieu du plateau, sans le couloir
export const FLIP = { y: 541, left: 98, right: 244, len: 64, rest: 0.49, up: -0.5, r0: 8, r1: 5 };
export const LANE = { x: 346, top: 212, rest: 560 };
export const LETTERS = "BIBAMUS".split("");
export const mirror = (s) => s.map(([x1, y1, x2, y2]) => [2 * MID - x1, y1, 2 * MID - x2, y2]);
export const SIDE = [[31, 434, 31, 495], [31, 495, 95, 534]]; // le guide entre le couloir perdu et le batteur
export const WALLS = [
  [8, 183, 8, 640], [358, 183, 358, 640], [334, LANE.top, 334, 640],
  [42, 228, 42, 388], [42, 388, 47, 388], [42, 228, 47, 284], [47, 284, 47, 388], // le mur entre la rampe du tourniquet et les cibles BIBA
  ...SIDE, ...mirror(SIDE),
  [112, 88, 112, 112], [151, 80, 151, 112], [191, 80, 191, 112], [230, 88, 230, 112], // les trois portes du haut
  [62, 424, 62, 478], [62, 478, 100, 506], ...mirror([[62, 424, 62, 478], [62, 478, 100, 506]]),
];
export const GATE = [334, 212, 359, 176]; // laisse sortir la bille du couloir, jamais y revenir
export const SLINGS = [[62, 424, 100, 506], ...mirror([[62, 424, 100, 506]])]; // les élastiques
export const BUMPERS = [[118, 208, 21], [222, 198, 21], [171, 268, 21]];
export const TARGETS = [0, 1, 2, 3].map((i) => [54, 290 + i * 24, 54, 310 + i * 24]).concat([0, 1, 2].map((i) => [324, 296 + i * 30, 324, 320 + i * 30])); // B I B A à gauche, M U S à droite
export const GATES = [[131, 100], [171, 96], [211, 100]];
export const HOLE = { x: 296, y: 236, r: 11 };
export const SPIN = { x: 25, y: 300 };
const PTS = { bumper: 100, sling: 10, spin: 50, gate: 500, letter: 750, word: 5000, hole: 1000, jackpot: 10000 };

const newBall = () => ({ x: LANE.x, y: LANE.rest, vx: 0, vy: 0, lane: true, held: 0, still: 0, on: true });
export function newGame() {
  return { score: 0, ball: 1, mult: 1, bestMult: 1, letters: LETTERS.map(() => false), gates: [false, false, false], words: 0, jackpots: 0, balls: [newBall()], flip: [{ a: FLIP.rest, w: 0, on: false }, { a: FLIP.rest, w: 0, on: false }],
    time: 0, saveUntil: 0, started: false, spin: 0, spinV: 0, hit: { bumper: [-9, -9, -9], sling: [-9, -9] }, events: [], auto: 0, over: false };
}
const gain = (g, n, x, y, text) => { const p = n * g.mult; g.score += p; g.events.push({ k: "points", n: p, x, y, text }); };
// La bille touche un point (px, py) à la distance `r` : elle rebondit. `cv` : la vitesse de ce point, `e` : le rebond.
function bounce(b, px, py, r, e, cx = 0, cy = 0) {
  let nx = b.x - px, ny = b.y - py;
  const d2 = nx * nx + ny * ny;
  if (d2 >= r * r) return 0;
  const d = Math.sqrt(d2) || 1e-6;
  nx /= d; ny /= d;
  b.x = px + nx * r; b.y = py + ny * r;
  const vn = (b.vx - cx) * nx + (b.vy - cy) * ny;
  if (vn >= 0) return 0.001;
  const k = vn < -45 ? 1 + e : 1;
  b.vx -= k * vn * nx; b.vy -= k * vn * ny;
  return -vn;
}
const near = ([x1, y1, x2, y2], x, y) => { const dx = x2 - x1, dy = y2 - y1, t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy))); return [x1 + dx * t, y1 + dy * t, t]; };
const seg = (b, s, r, e) => { const [px, py] = near(s, b.x, b.y); return bounce(b, px, py, BR + r, e); };
// Les bouts du batteur `i` (0 : gauche, 1 : droite).
export const flipper = (g, i) => { const s = i ? -1 : 1, x = i ? FLIP.right : FLIP.left, a = g.flip[i].a; return [x, FLIP.y, x + s * Math.cos(a) * FLIP.len, FLIP.y + Math.sin(a) * FLIP.len]; };

export function launch(g, power) { // `power` de 0 à 1 : la bille part du couloir
  const b = g.balls.find((o) => o.lane && o.vy === 0);
  if (!b) return false;
  b.vy = -(680 + 440 * Math.max(0, Math.min(1, power))) * (0.98 + Math.random() * 0.04);
  g.started = true;
  return true;
}
function kick(b, nx, ny, v, loose = 0.12) { const vn = b.vx * nx + b.vy * ny; b.vx += (v - vn) * nx; b.vy += (v - vn) * ny; const a = (Math.random() - 0.5) * loose, c = Math.cos(a), s = Math.sin(a), vx = b.vx; b.vx = vx * c - b.vy * s; b.vy = vx * s + b.vy * c; }

export function step(g) {
  if (g.over) return;
  g.time += STEP;
  const t = g.time;
  for (const f of g.flip) { // un batteur monte vite et redescend plus doucement
    const to = f.on ? FLIP.up : FLIP.rest, v = f.on ? -21 : 11, a = f.a + v * STEP;
    if (f.on ? a <= to : a >= to) { f.w = 0; f.a = to; } else { f.w = v; f.a = a; }
  }
  g.spin += g.spinV * STEP; g.spinV *= 1 - 0.9 * STEP;
  if (Math.abs(g.spinV) < 0.6) g.spinV = 0;
  const turns = Math.floor(Math.abs(g.spin) / 3.14159); if (turns !== g.turns) { if (g.turns !== undefined && g.spinV) gain(g, PTS.spin, SPIN.x + 30, SPIN.y, ""); g.turns = turns; }
  if (g.auto && t > g.auto && !g.balls.some((b) => b.lane)) { g.balls.push(newBall()); launch(g, 0.75); g.auto = 0; }
  for (const b of g.balls) {
    if (b.held) { // dans le trou : il la garde une seconde, puis la renvoie
      if (t < b.held) continue;
      b.held = 0; b.y += 16; b.x -= 10; b.vx = -190 - Math.random() * 120; b.vy = 120; b.free = t + 0.4;
      continue;
    }
    if (b.lane && b.vy === 0 && b.y >= LANE.rest) continue; // elle attend le lanceur
    b.vy += G * STEP;
    b.vx *= 1 - 0.12 * STEP; b.vy *= 1 - 0.12 * STEP;
    const v2 = b.vx * b.vx + b.vy * b.vy; if (v2 > 1500 * 1500) { const k = 1500 / Math.sqrt(v2); b.vx *= k; b.vy *= k; }
    const py = b.y;
    b.x += b.vx * STEP; b.y += b.vy * STEP;
    if (b.lane) {
      if (b.y >= LANE.rest) { b.y = LANE.rest; b.x = LANE.x; b.vx = b.vy = 0; continue; } // pas assez fort : elle revient
      if (b.x < 330 || (b.y < 150 && b.x < 340)) { b.lane = false; if (!g.multi) g.saveUntil = g.saveUntil || t + SAVE; }
    }
    // le haut arrondi
    if (b.y < ARCH.y) { const dx = b.x - ARCH.x, dy = b.y - ARCH.y, d = Math.sqrt(dx * dx + dy * dy); if (d > ARCH.r - BR) { const nx = -dx / d, ny = -dy / d, vn = b.vx * nx + b.vy * ny; b.x = ARCH.x - nx * (ARCH.r - BR); b.y = ARCH.y - ny * (ARCH.r - BR); if (vn < 0) { const k = vn < -220 ? 1.25 : 1; b.vx -= k * vn * nx; b.vy -= k * vn * ny; } } }
    for (const s of WALLS) seg(b, s, 1.5, 0.35);
    if (!b.lane) seg(b, GATE, 1.5, 0.3);
    SLINGS.forEach((s, i) => { const h = seg(b, s, 2, 0.3); if (h > 60) { const nx = i ? -0.907 : 0.907; kick(b, nx, -0.42, 400, 0.7); g.hit.sling[i] = t; gain(g, PTS.sling, b.x, b.y, ""); } });
    BUMPERS.forEach(([x, y, r], i) => { if (bounce(b, x, y, BR + r, 0.3)) { const dx = b.x - x, dy = b.y - y, d = Math.sqrt(dx * dx + dy * dy); kick(b, dx / d, dy / d, 440); g.hit.bumper[i] = t; gain(g, PTS.bumper, x, y - 26, ""); } });
    TARGETS.forEach((s, i) => {
      if (g.letters[i]) return;
      if (seg(b, s, 3, 0.45) > 20) {
        g.letters[i] = true;
        gain(g, PTS.letter, s[0] + (i < 4 ? 36 : -36), s[1] + 8, "");
        g.events.push({ k: "letter", i });
        if (g.letters.every(Boolean)) { g.words++; gain(g, PTS.word, MID, 330, "BIBAMUS !"); g.letters = LETTERS.map(() => false); g.events.push({ k: "word" }); if (g.balls.length < 3) { g.multi = true; g.auto = t + 1.2; } }
      }
    });
    GATES.forEach(([x, y], i) => {
      if (!((py < y) !== (b.y < y)) || Math.abs(b.x - x) > 19) return;
      if (!g.gates[i]) { g.gates[i] = true; gain(g, PTS.gate, x, y + 22, ""); }
      if (g.gates.every(Boolean)) { g.gates = [false, false, false]; if (g.mult < 5) g.mult++; g.bestMult = Math.max(g.bestMult, g.mult); g.events.push({ k: "mult", n: g.mult }); }
    });
    if (b.x < 42 && (py < SPIN.y) !== (b.y < SPIN.y)) g.spinV = Math.max(-46, Math.min(46, b.vy / 14));
    if (!b.lane && (b.free || 0) < t) { const dx = b.x - HOLE.x, dy = b.y - HOLE.y; if (dx * dx + dy * dy < 64 && b.vx * b.vx + b.vy * b.vy < 750 * 750) { b.x = HOLE.x; b.y = HOLE.y; b.vx = b.vy = 0; b.held = t + 0.9; const jack = g.balls.length > 1; if (jack) g.jackpots++; gain(g, jack ? PTS.jackpot : PTS.hole, HOLE.x - 30, HOLE.y - 20, jack ? "Jackpot !" : ""); continue; } }
    // les batteurs
    for (let i = 0; i < 2; i++) {
      const s = flipper(g, i), [px, qy, k] = near(s, b.x, b.y), w = g.flip[i].w * (i ? -1 : 1), r = FLIP.r0 + (FLIP.r1 - FLIP.r0) * k;
      bounce(b, px, qy, BR + r, w ? 0.15 : 0.3, -w * (qy - s[1]), w * (px - s[0]));
    }
    // une bille posée quelque part où elle ne bouge plus (jamais sur un batteur levé) : une pichenette
    if (b.vx * b.vx + b.vy * b.vy < 60 && b.y < 500) { b.still += STEP; if (b.still > 1.5) { b.still = 0; b.vx += (Math.random() - 0.5) * 260; b.vy -= 200; } } else b.still = 0;
    if (b.y > 640) b.on = false;
  }
  for (let i = 0; i < g.balls.length; i++) for (let j = i + 1; j < g.balls.length; j++) { // deux billes se cognent
    const a = g.balls[i], b = g.balls[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.sqrt(dx * dx + dy * dy);
    if (d >= 2 * BR || d === 0 || a.held || b.held) continue;
    const nx = dx / d, ny = dy / d, p = (2 * BR - d) / 2, vn = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
    a.x -= nx * p; a.y -= ny * p; b.x += nx * p; b.y += ny * p;
    if (vn > 0) { a.vx -= 0.95 * vn * nx; a.vy -= 0.95 * vn * ny; b.vx += 0.95 * vn * nx; b.vy += 0.95 * vn * ny; }
  }
  if (g.balls.some((b) => !b.on)) {
    g.balls = g.balls.filter((b) => b.on);
    if (g.balls.length < 2 && !g.auto) g.multi = false;
    if (!g.balls.length && !g.auto) {
      if (t < g.saveUntil) { g.saveUntil = 0.001; g.auto = t + 0.6; g.events.push({ k: "saved" }); } // rendue une fois par bille
      else if (g.ball >= BALLS) { g.over = true; g.events.push({ k: "over" }); }
      else { g.ball++; g.mult = 1; g.gates = [false, false, false]; g.saveUntil = 0; g.started = false; g.balls = [newBall()]; g.events.push({ k: "next", n: g.ball }); }
    }
  }
}

// Reprendre une partie en ligne sur un autre appareil : on repart à la bille suivante, avec le score du serveur.
export const resumeGame = (score, balls) => ({ ...newGame(), score, ball: Math.min(BALLS, balls + 1) });
// Dans BarLife : le score à battre de chaque client (darts.js, CLIENTS).
export const TARGET_SCORES = { tourist: 8000, fan: 15000, regular: 30000 };
export const num = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, ".");
