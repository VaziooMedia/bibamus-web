// The Pool Game (BibaPlay et BarLife) : la physique des billes et les règles du 8-ball, sans dessin (Mehdi, 2027-01-02 ; docs/BIBAPLAY.md). Écrans : PoolPlay.jsx, ThePoolGame.jsx, PoolOnline.jsx ; dessins : poolArt.js.
// Distances en millimètres, temps en secondes. La physique n'emploie que + - * / et la racine carrée, avec un pas fixe : le même coup donne exactement le même résultat sur tous les téléphones.
// En ligne, il suffit donc d'envoyer le coup (`pack`). Changer une constante d'ici change aussi les parties en cours : les deux joueurs doivent avoir la même version.
export const W = 1000, H = 2000, R = 29; // le tapis (debout, comme le téléphone) et le rayon d'une bille
export const DT = 0.001;
const SLIDE = 1960, ROLL = 190; // freinage quand la bille glisse, puis quand elle roule (mm/s²)
const E_BALL = 0.95, E_RAIL = 0.78, E_JAW = 0.65;
export const CORNER = 92, SIDE = 72; // où s'arrêtent les bandes, près des poches
export const POCKETS = [[-16, -16, 64], [W + 16, -16, 64], [-40, H / 2, 60], [W + 40, H / 2, 60], [-16, H + 16, 64], [W + 16, H + 16, 64]]; // x, y, rayon de chute
const JAWS = [[0, CORNER], [0, H / 2 - SIDE], [0, H / 2 + SIDE], [0, H - CORNER], [W, CORNER], [W, H / 2 - SIDE], [W, H / 2 + SIDE], [W, H - CORNER], [CORNER, 0], [W - CORNER, 0], [CORNER, H], [W - CORNER, H]];
export const HEAD = H * 0.75, FOOT = H * 0.25; // la blanche part d'en bas, le triangle est en haut
export const kindOf = (id) => (id === 0 ? "cue" : id === 8 ? "black" : id < 8 ? "solid" : "stripe");

const ball = (id, x, y) => ({ id, x, y, vx: 0, vy: 0, sx: 0, sy: 0, z: 0, on: true }); // s : la vitesse à laquelle elle roulerait ; z : l'effet de côté
// Le triangle : la 8 au milieu, une pleine et une rayée aux deux coins. `seed` : petit désordre, pour que deux casses ne se ressemblent pas.
function rack(seed) {
  let k = seed >>> 0 || 1;
  const rnd = () => { k = (Math.imul(k, 1103515245) + 12345) >>> 0; return ((k >>> 8) % 1000) / 1000; };
  const solids = [1, 2, 3, 4, 5, 6, 7], stripes = [9, 10, 11, 12, 13, 14, 15];
  const take = (a) => a.splice(Math.floor(rnd() * a.length), 1)[0];
  const order = Array(15).fill(0);
  order[4] = 8;
  const flip = rnd() < 0.5;
  order[10] = take(flip ? solids : stripes);
  order[14] = take(flip ? stripes : solids);
  const rest = [...solids, ...stripes];
  for (let i = 0; i < 15; i++) if (!order[i]) order[i] = take(rest);
  const balls = [ball(0, W / 2, HEAD)];
  let n = 0;
  for (let row = 0; row < 5; row++) for (let c = 0; c <= row; c++) balls.push(ball(order[n++], W / 2 + (c - row / 2) * (2 * R + 0.6) + (rnd() - 0.5) * 0.5, FOOT - row * 1.7321 * (R + 0.3) + (rnd() - 0.5) * 0.5));
  return balls.sort((a, b) => a.id - b.id);
}
const moving = (b) => b.on && (b.vx !== 0 || b.vy !== 0 || b.sx !== 0 || b.sy !== 0);
// Un coup : `dx, dy` la direction (unitaire), `power` de 0 à 1, `side` et `top` l'endroit touché sur la blanche (-1 à 1).
export function strike(balls, { dx, dy, power, side = 0, top = 0 }) {
  const v = 120 + power * Math.sqrt(power) * 7200, b = balls[0];
  b.vx = dx * v; b.vy = dy * v;
  b.sx = b.vx * top * 1.25; b.sy = b.vy * top * 1.25;
  b.z = side * v * 0.55;
}
// Un pas de temps. `log` : { first : la première bille touchée, potted : [] }.
export function step(balls, log) {
  if (++log.steps > 40000) return false; // 40 secondes : on n'attend pas plus
  let any = false;
  for (const b of balls) {
    if (!moving(b)) continue;
    any = true;
    const ux = b.vx - b.sx, uy = b.vy - b.sy, u = Math.sqrt(ux * ux + uy * uy);
    if (u > 3.5 * SLIDE * DT) {
      const k = (SLIDE * DT) / u;
      b.vx -= ux * k; b.vy -= uy * k;
      b.sx += 2.5 * ux * k; b.sy += 2.5 * uy * k;
    } else {
      let vx = (5 * b.vx + 2 * b.sx) / 7, vy = (5 * b.vy + 2 * b.sy) / 7;
      const v = Math.sqrt(vx * vx + vy * vy);
      if (v < 3) { vx = 0; vy = 0; b.z = 0; } else { const k = (v - ROLL * DT) / v; vx *= k; vy *= k; }
      b.vx = b.sx = vx; b.vy = b.sy = vy;
    }
    b.z -= b.z * 0.9 * DT;
    b.x += b.vx * DT; b.y += b.vy * DT;
    // les bandes
    const inY = (b.y > CORNER && b.y < H / 2 - SIDE) || (b.y > H / 2 + SIDE && b.y < H - CORNER), inX = b.x > CORNER && b.x < W - CORNER;
    if (inY && ((b.x < R && b.vx < 0) || (b.x > W - R && b.vx > 0))) { const d = b.vx < 0 ? 1 : -1; b.vx = -b.vx * E_RAIL; b.vy = b.vy * 0.96 + d * b.z * 0.45; b.sx *= -0.3; b.z *= 0.5; log.rail = true; }
    if (inX && ((b.y < R && b.vy < 0) || (b.y > H - R && b.vy > 0))) { const d = b.vy < 0 ? -1 : 1; b.vy = -b.vy * E_RAIL; b.vx = b.vx * 0.96 + d * b.z * 0.45; b.sy *= -0.3; b.z *= 0.5; log.rail = true; }
    if (b.x < CORNER + R || b.x > W - CORNER - R || b.y < CORNER + R || b.y > H - CORNER - R) for (const [jx, jy] of JAWS) {
      const nx = b.x - jx, ny = b.y - jy, d2 = nx * nx + ny * ny;
      if (d2 >= R * R || d2 === 0) continue;
      const d = Math.sqrt(d2), vn = (b.vx * nx + b.vy * ny) / d;
      if (vn < 0) { b.vx -= ((1 + E_JAW) * vn * nx) / d; b.vy -= ((1 + E_JAW) * vn * ny) / d; b.sx *= 0.4; b.sy *= 0.4; }
      b.x = jx + (nx / d) * R; b.y = jy + (ny / d) * R;
    }
    const out = b.x < -60 || b.x > W + 60 || b.y < -60 || b.y > H + 60;
    let best = -1, near = 1e9;
    for (let i = 0; i < 6; i++) { const px = b.x - POCKETS[i][0], py = b.y - POCKETS[i][1], d2 = px * px + py * py; if (d2 < POCKETS[i][2] * POCKETS[i][2] || (out && d2 < near)) { near = d2; best = i; } }
    if (best >= 0) { b.on = false; b.vx = b.vy = b.sx = b.sy = b.z = 0; log.potted.push({ id: b.id, pocket: best }); }
  }
  for (let i = 0; i < balls.length; i++) {
    const a = balls[i];
    if (!a.on) continue;
    for (let j = i + 1; j < balls.length; j++) {
      const b = balls[j];
      if (!b.on) continue;
      const nx = b.x - a.x;
      if (nx > 2 * R || nx < -2 * R) continue;
      const ny = b.y - a.y, d2 = nx * nx + ny * ny;
      if (d2 >= 4 * R * R || d2 === 0) continue;
      const d = Math.sqrt(d2), ex = nx / d, ey = ny / d, vn = (a.vx - b.vx) * ex + (a.vy - b.vy) * ey, gap = (2 * R - d) / 2;
      a.x -= ex * gap; a.y -= ey * gap; b.x += ex * gap; b.y += ey * gap;
      if (vn <= 0) continue;
      const k = ((1 + E_BALL) / 2) * vn;
      a.vx -= k * ex; a.vy -= k * ey; b.vx += k * ex; b.vy += k * ey;
      if (a.id === 0 && log.first === null) log.first = b.id;
      log.hits = (log.hits || 0) + 1;
      any = true;
    }
  }
  return any;
}
export const newLog = () => ({ steps: 0, first: null, potted: [], rail: false });
export function runShot(balls, shot) { const log = newLog(); strike(balls, shot); while (step(balls, log)); return log; }

// ---- Les règles du 8-ball ----
// `solo` : un seul joueur qui vide la table avec le moins de coups, dans l'ordre qu'il veut, la 8 en dernier.
export function newGame(names, seed, first = 0) {
  return { balls: rack(seed), players: names.map((name) => ({ name, group: null, shots: 0, potted: 0, run: 0, best: 0 })), turn: first, breaking: true, hand: "kitchen", winner: null, why: "" };
}
export const leftOf = (g, group) => g.balls.filter((b) => b.on && kindOf(b.id) === group).length;
const groupNow = (g) => (g.players[g.turn].group && leftOf(g, g.players[g.turn].group) === 0 ? "black" : g.players[g.turn].group); // ce que je dois toucher en premier ; null : table ouverte
const soloLeft = (g) => leftOf(g, "solid") + leftOf(g, "stripe");
export const legal = (g, id) => {
  if (id === 0) return false;
  if (g.players.length === 1) return id !== 8 || soloLeft(g) === 0;
  const t = groupNow(g);
  return t === null ? id !== 8 : kindOf(id) === t;
};
// Le coup est fini : qui joue, et pourquoi. `before` : ce que le joueur devait viser avant le coup.
export function judge(g, log, before) {
  const p = g.players[g.turn], solo = g.players.length === 1, ids = log.potted.map((x) => x.id);
  p.shots++;
  let foul = "";
  if (ids.includes(0)) foul = "La blanche est tombée";
  else if (log.first === null) foul = "Aucune bille touchée";
  else if (!before.legal.includes(log.first)) foul = log.first === 8 ? "La noire touchée en premier" : "Mauvaise bille touchée";
  const mine = ids.filter((id) => id !== 0 && id !== 8);
  const res = { foul, potted: ids, groups: false, again: false };
  if (ids.includes(8)) {
    if (g.breaking) { const b = g.balls[8]; b.on = true; b.x = W / 2; b.y = FOOT; while (g.balls.some((o) => o !== b && o.on && (o.x - b.x) ** 2 + (o.y - b.y) ** 2 < 4 * R * R)) b.y -= 5; res.spot = true; } // à la casse, la noire revient
    else if (before.target === "black" && !foul) { g.winner = g.turn; g.why = solo ? "" : "La noire est rentrée"; p.potted++; return res; }
    else { if (solo) { g.winner = -1; } else g.winner = 1 - g.turn; g.why = foul && before.target === "black" ? "La noire est rentrée sur une faute" : "La noire est rentrée trop tôt"; return res; }
  }
  if (!solo && !p.group && !g.breaking && !foul && mine.length) {
    p.group = kindOf(mine[0]); g.players[1 - g.turn].group = p.group === "solid" ? "stripe" : "solid"; res.groups = true;
  }
  const good = solo ? mine : mine.filter((id) => !p.group || kindOf(id) === p.group);
  p.potted += good.length;
  p.run = good.length && !foul ? p.run + good.length : 0;
  p.best = Math.max(p.best, p.run);
  res.again = solo || (!foul && good.length > 0);
  if (ids.includes(0)) { const b = g.balls[0]; b.on = true; b.x = W / 2; b.y = HEAD; while (!freeAt(g, b.x, b.y)) b.x += 7; }
  g.hand = foul ? "table" : null;
  g.breaking = false;
  if (!res.again) { p.run = 0; g.turn = 1 - g.turn; }
  return res;
}
export const freeAt = (g, x, y) => x >= R && x <= W - R && y >= R && y <= H - R && g.balls.every((b) => b.id === 0 || !b.on || (b.x - x) ** 2 + (b.y - y) ** 2 >= 4 * R * R + 1);
export const beforeShot = (g) => ({ target: g.players.length === 1 ? (soloLeft(g) === 0 ? "black" : null) : groupNow(g), legal: g.balls.filter((b) => b.on && legal(g, b.id)).map((b) => b.id) });

// ---- Viser ----
// La première chose que la blanche rencontre : { x, y : où elle sera, id : la bille touchée ou null, nx, ny : où part cette bille }.
export function firstHit(balls, x, y, dx, dy, skip = 0) {
  let best = 1e9, hit = null;
  for (const b of balls) {
    if (!b.on || b.id === skip) continue;
    const ox = b.x - x, oy = b.y - y, along = ox * dx + oy * dy;
    if (along <= 0) continue;
    const off2 = ox * ox + oy * oy - along * along;
    if (off2 >= 4 * R * R) continue;
    const t = along - Math.sqrt(4 * R * R - off2);
    if (t < best && t > -1) { best = t; hit = b; }
  }
  const tx = dx > 0 ? (W - R - x) / dx : dx < 0 ? (R - x) / dx : 1e9, ty = dy > 0 ? (H - R - y) / dy : dy < 0 ? (R - y) / dy : 1e9, wall = Math.max(0, Math.min(tx, ty));
  if (!hit || wall < best) return { x: x + dx * wall, y: y + dy * wall, id: null };
  const gx = x + dx * best, gy = y + dy * best;
  return { x: gx, y: gy, id: hit.id, nx: (hit.x - gx) / (2 * R), ny: (hit.y - gy) / (2 * R) };
}
const clear = (balls, ax, ay, bx, by, skip) => { // rien entre a et b, à une bille près
  const dx = bx - ax, dy = by - ay, L = Math.sqrt(dx * dx + dy * dy) || 1;
  return balls.every((b) => { if (!b.on || skip.includes(b.id)) return true; const ox = b.x - ax, oy = b.y - ay, t = (ox * dx + oy * dy) / L; if (t < 0 || t > L) return true; const o = ox * ox + oy * oy - t * t; return o >= 4 * R * R * 0.98; });
};
// ---- BibAI ---- `err` : l'écart de visée (en rayons), `look` : combien de coups il essaie dans sa tête.
export const LEVELS = { easy: { err: 0.045, look: 1 }, medium: { err: 0.016, look: 4 }, hard: { err: 0.005, look: 10 } };
const gauss = (rnd) => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
function pots(g) { // les billes que la blanche peut rentrer directement, les plus faciles d'abord
  const c = g.balls[0], out = [];
  for (const b of g.balls) {
    if (!b.on || !legal(g, b.id)) continue;
    POCKETS.forEach(([px, py], i) => {
      const ax = px < 0 ? px + 30 : px > W ? px - 30 : px, ay = py < 0 ? py + 30 : py > H ? py - 30 : py;
      let tx = ax - b.x, ty = ay - b.y; const far = Math.sqrt(tx * tx + ty * ty) || 1; tx /= far; ty /= far;
      if ((i === 2 || i === 3) && Math.abs(tx) < 0.5) return; // poche du milieu : pas de biais
      const gx = b.x - tx * 2 * R, gy = b.y - ty * 2 * R;
      let dx = gx - c.x, dy = gy - c.y; const near = Math.sqrt(dx * dx + dy * dy) || 1; dx /= near; dy /= near;
      const cut = dx * tx + dy * ty;
      if (cut < 0.2 || !clear(g.balls, c.x, c.y, gx, gy, [0, b.id]) || !clear(g.balls, b.x, b.y, ax, ay, [0, b.id])) return;
      out.push({ dx, dy, id: b.id, ease: cut * cut / (1 + (near * far) / 700000), speed: Math.min(1, (0.16 + (near + far / cut) / 5200)) });
    });
  }
  return out.sort((a, b) => b.ease - a.ease);
}
export function robot(g, level, rnd = Math.random) {
  const L = LEVELS[level], c = g.balls[0];
  if (g.breaking) { c.x = W / 2 + (rnd() - 0.5) * 300; c.y = HEAD; const dx = W / 2 - c.x, dy = FOOT + 2 * R - c.y, d = Math.sqrt(dx * dx + dy * dy); return aim(dx / d, dy / d, 0.97, 0); }
  if (g.hand) { // bille en main : la meilleure place parmi quelques-unes
    let best = null;
    for (let i = 0; i < 20 * L.look; i++) { const x = R + rnd() * (W - 2 * R), y = R + rnd() * (H - 2 * R); if (!freeAt(g, x, y)) continue; c.x = x; c.y = y; const e = (pots(g)[0] || { ease: 0 }).ease; if (!best || e > best.e) best = { x, y, e }; }
    if (best) { c.x = best.x; c.y = best.y; }
  }
  const list = pots(g).slice(0, L.look), before = beforeShot(g);
  const score = (shot) => { // il joue le coup dans sa tête
    const balls = g.balls.map((b) => ({ ...b })), log = runShot(balls, shot), ids = log.potted.map((p) => p.id);
    if (ids.includes(0) || log.first === null || !before.legal.includes(log.first)) return -5;
    if (ids.includes(8)) return before.target === "black" ? 50 : -50;
    const good = ids.filter((id) => before.legal.includes(id)).length;
    return good * 4 + (good && L.look > 4 ? (pots({ ...g, balls })[0] || { ease: 0 }).ease * 2 : 0);
  };
  let best = null;
  for (const s of list) for (const top of L.look > 4 ? [0, -0.6, 0.6] : [0]) { const shot = { dx: s.dx, dy: s.dy, power: s.speed, side: 0, top }, v = L.look === 1 ? 1 : score(shot); if (!best || v > best.v) best = { shot, v }; }
  if (!best || best.v < 0) for (let i = 0; i < 12 * Math.min(4, L.look) && !(best && best.v >= 0 && i > 8); i++) { // rien de direct : au moins toucher une bonne bille
    const a = rnd() * 2 * Math.PI, shot = { dx: Math.cos(a), dy: Math.sin(a), power: 0.25 + rnd() * 0.4, side: 0, top: 0 }, v = score(shot);
    if (!best || v > best.v) best = { shot, v };
  }
  return aim(best.shot.dx, best.shot.dy, best.shot.power, best.shot.top);
  function aim(dx, dy, power, top) { const e = gauss(rnd) * L.err * 0.35, x = dx - dy * e, y = dy + dx * e, d = Math.sqrt(x * x + y * y); return { dx: x / d, dy: y / d, power: Math.max(0.05, Math.min(1, power * (1 + gauss(rnd) * L.err * 2))), side: 0, top }; }
}

// ---- Le coup, tel qu'il est joué et envoyé : des entiers, pour que les deux téléphones calculent la même chose ----
// [direction x, direction y (millionièmes), force (millièmes), côté, hauteur (centièmes), la blanche x, y (dixièmes de millimètre)]
export const pack = (g, s) => [s.dx * 1e6, s.dy * 1e6, s.power * 1000, (s.side || 0) * 100, (s.top || 0) * 100, g.balls[0].x * 10, g.balls[0].y * 10].map((v) => Math.round(v) || 0);
// Le coup prêt à jouer. Quand le joueur a la blanche en main, elle se pose d'abord là où il l'a mise.
export function unpack(g, [a, b, p, side, top, x, y]) {
  const d = Math.sqrt(a * a + b * b) || 1;
  if (g.hand) { g.balls[0].x = x / 10; g.balls[0].y = y / 10; g.hand = null; }
  return { dx: a / d, dy: b / d, power: p / 1000, side: side / 100, top: top / 100 };
}
// Un coup entier, d'un trait : rend ce que `judge` en dit. Sert au serveur (qui joue ensuite ?) et à rejouer une partie reprise.
export function playShot(g, packed) {
  const before = beforeShot(g);
  return judge(g, runShot(g.balls, unpack(g, packed)), before);
}
export const replay = (g, shots) => { for (const s of shots) { if (g.winner !== null) break; playShot(g, s); } return g; };
