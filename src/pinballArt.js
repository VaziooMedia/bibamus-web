// The Pinball Game : le dessin du flipper sur un canevas, dans le même « Néon » que The Pool Game (Mehdi, 2027-01-02). La bille et les points : pinball.js ; les doigts et les pages : PinballPlay.jsx.
import { COLORS } from "./constants.js";
import { BR, BUMPERS, FLIP, GATE, GATES, HOLE, LANE, LETTERS, MID, SIDE, SLINGS, SPIN, TARGETS, WALLS, flipper, mirror } from "./pinball.js";

const GREEN = COLORS.amber, PINK = COLORS.pinkFluo, INK = COLORS.ink, SOFT = COLORS.inkSoft, LINE = COLORS.paperAlt, GOLD = "#F2C94C";
const VW = 390, VH = 644, X0 = 12, Y0 = 10;
const calm = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const tint = (i) => (i === 1 || i > 3 ? GREEN : INK); // le nom Bibamus : B blanc, I vert, BA blanc, MUS vert
export const waiting = (g) => g.balls.some((b) => b.lane && b.vy === 0); // une bille attend le lanceur

// Un peintre par canevas. `ui` : { clock, pull, shake, floats, trail } (PinballPlay.jsx).
export function painter(cv) {
  const cx = cv.getContext("2d");
  let scale = 1, offX = 0, dpr = 1, fine = 1, table = null;
  const lit = (c, color, blur, f) => { c.shadowColor = color; c.shadowBlur = blur * fine; f(); c.shadowBlur = 0; };
  const line = (c, pts, color, w, blur = 0) => lit(c, color, blur, () => { c.strokeStyle = color; c.lineWidth = w; c.lineCap = c.lineJoin = "round"; c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); });
  const outline = (c) => { c.beginPath(); c.moveTo(5, 622); c.lineTo(5, 183); c.arc(183, 183, 178, Math.PI, 0); c.lineTo(361, 622); c.closePath(); };
  // La table ne bouge pas : dessinée une fois par taille d'écran.
  function paint(c) {
    lit(c, "rgba(57,255,102,.75)", 22, () => { outline(c); c.fillStyle = "#050B12"; c.fill(); c.strokeStyle = GREEN; c.lineWidth = 2.6; c.stroke(); });
    c.save(); outline(c); c.clip();
    const g = c.createRadialGradient(171, 300, 30, 171, 300, 380); g.addColorStop(0, "#0F2134"); g.addColorStop(1, "#060E18"); c.fillStyle = g; c.fillRect(0, 0, 370, 630);
    c.fillStyle = "#0A1725"; c.fillRect(336, 212, 24, 420);
    c.fillStyle = "rgba(57,255,102,.10)"; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(18, 372 - i * 32); c.lineTo(25, 362 - i * 32); c.lineTo(32, 372 - i * 32); c.fill(); } // la rampe du tourniquet
    c.restore();
    const wall = (s, color = GREEN) => line(c, [[s[0], s[1]], [s[2], s[3]]], color, 3, 6);
    line(c, [[334, 212], [334, 622]], GREEN, 3, 6);
    line(c, [[42, 388], [42, 228], [47, 284], [47, 388], [42, 388]], GREEN, 3, 6);
    for (const s of [SIDE, mirror(SIDE)]) line(c, [[s[0][0], s[0][1]], [s[0][2], s[0][3]], [s[1][2], s[1][3]]], GREEN, 3, 6);
    for (const s of WALLS.filter((w) => w[1] < 100 && w[0] > 100)) wall(s);
    wall(GATE, LINE);
    for (const m of [(x) => x, (x) => 2 * MID - x]) { c.beginPath(); c.moveTo(m(62), 424); c.lineTo(m(62), 478); c.lineTo(m(100), 506); c.closePath(); c.fillStyle = "rgba(239,0,124,.16)"; c.fill(); line(c, [[m(62), 424], [m(62), 478], [m(100), 506]], PINK, 3, 6); }
    lit(c, GOLD, 12, () => { c.beginPath(); c.arc(HOLE.x, HOLE.y, 12, 0, 7); c.fillStyle = "#03070C"; c.fill(); c.strokeStyle = GOLD; c.lineWidth = 2.4; c.stroke(); });
  }
  function size() {
    const b = cv.parentElement.getBoundingClientRect();
    if (!b.width || !b.height) return;
    dpr = Math.min(3, window.devicePixelRatio || 1);
    cv.width = b.width * dpr;
    cv.height = b.height * dpr;
    scale = Math.min(b.width / VW, b.height / VH);
    fine = scale * dpr;
    offX = (b.width - VW * scale) / 2;
    table = document.createElement("canvas");
    table.width = cv.width;
    table.height = cv.height;
    const t = table.getContext("2d");
    t.setTransform(fine, 0, 0, fine, (offX + X0 * scale) * dpr, Y0 * fine);
    paint(t);
  }
  function draw(g, ui) {
      const { clock, pull, shake } = ui;
    cx.setTransform(1, 0, 0, 1, 0, 0); cx.clearRect(0, 0, cv.width, cv.height); cx.drawImage(table, 0, 0);
    const sh = shake > clock && !calm ? Math.sin(clock * 90) * 2 * (shake - clock) * 5 : 0;
    cx.setTransform(scale * dpr, 0, 0, scale * dpr, (offX + (X0 + sh) * scale) * dpr, Y0 * scale * dpr);
    const t = g.time, fresh = (at, d) => Math.max(0, 1 - (t - at) / d);
    // BIBAMUS au milieu : chaque lettre s'allume avec sa cible
    cx.textAlign = "center"; cx.textBaseline = "middle"; cx.font = "900 27px Urbanist, sans-serif";
    LETTERS.forEach((l, i) => { const x = MID + (i - 3) * 25, on = g.letters[i], color = tint(i); cx.globalAlpha = on ? 1 : 0.16; lit(cx, color, on ? 14 : 0, () => { cx.fillStyle = color; cx.fillText(l, x, 352); }); });
    cx.globalAlpha = 1;
    // les cibles
    TARGETS.forEach((s, i) => { const on = g.letters[i], color = tint(i), x = s[0]; if (on) { cx.globalAlpha = 0.25; line(cx, [[x, s[1]], [x, s[3]]], color, 2); cx.globalAlpha = 1; } else { line(cx, [[x, s[1] + 2.5], [x, s[3] - 2.5]], color, 5, 7); cx.font = "800 12px Urbanist, sans-serif"; cx.fillStyle = color; cx.fillText(LETTERS[i], x + (i < 4 ? 13 : -13), (s[1] + s[3]) / 2); } });
    // les portes du haut
    GATES.forEach(([x, y], i) => { cx.beginPath(); cx.arc(x, y + 1, 6, 0, 7); lit(cx, GREEN, g.gates[i] ? 14 : 0, () => { cx.fillStyle = g.gates[i] ? GREEN : LINE; cx.fill(); }); });
    // les bumpers
    BUMPERS.forEach(([x, y, r], i) => {
      const k = fresh(g.hit.bumper[i], 0.18), R = r + k * 3;
      lit(cx, PINK, 12 + k * 20, () => { cx.beginPath(); cx.arc(x, y, R, 0, 7); cx.fillStyle = k > 0 ? PINK : "#0D1B2A"; cx.fill(); cx.strokeStyle = PINK; cx.lineWidth = 3.4; cx.stroke(); });
      cx.beginPath(); cx.arc(x, y, R * 0.55, 0, 7); cx.strokeStyle = k > 0 ? INK : GREEN; cx.lineWidth = 2.4; cx.stroke(); cx.fillStyle = k > 0 ? INK : GREEN; cx.beginPath(); cx.arc(x, y, 4, 0, 7); cx.fill();
    });
    // les élastiques
    SLINGS.forEach((s, i) => { const k = fresh(g.hit.sling[i], 0.15), mx = (s[0] + s[2]) / 2 + (i ? -7 : 7) * k, my = (s[1] + s[3]) / 2 - 4 * k; line(cx, [[s[0], s[1]], [mx, my], [s[2], s[3]]], k > 0 ? INK : PINK, 4, 10); });
    // le tourniquet
    { const k = Math.cos(g.spin), h = 9 * Math.abs(k) + 1.5; lit(cx, GREEN, g.spinV ? 12 : 0, () => { cx.fillStyle = k > 0 ? GREEN : INK; cx.fillRect(11, SPIN.y - h / 2, 28, h); }); }
    // le trou : plus on est à deux billes, plus il vaut cher
    { const two = g.balls.length > 1; cx.globalAlpha = two ? 0.6 + 0.4 * Math.sin(clock * 9) : 0.7; cx.font = `800 ${two ? 12 : 10.5}px Urbanist, sans-serif`; cx.fillStyle = GOLD; cx.fillText(two ? "JACKPOT" : "+ 1.000", HOLE.x - 2, HOLE.y + 23); cx.globalAlpha = 1; }
    // les batteurs, blancs au bout rose comme la queue du billard
    for (const i of [0, 1]) {
      const [x1, y1, x2, y2] = flipper(g, i), a = Math.atan2(y2 - y1, x2 - x1), L = FLIP.len, r0 = FLIP.r0, r1 = FLIP.r1;
      const body = (from, color) => { cx.save(); cx.translate(x1, y1); cx.rotate(a); cx.beginPath(); cx.arc(0, 0, r0, Math.PI / 2, -Math.PI / 2); cx.lineTo(L, -r1); cx.arc(L, 0, r1, -Math.PI / 2, Math.PI / 2); cx.closePath(); if (from) { cx.clip(); cx.fillStyle = color; cx.fillRect(from, -10, 40, 20); } else { lit(cx, "rgba(242,242,232,.5)", g.flip[i].on ? 14 : 5, () => { cx.fillStyle = color; cx.fill(); }); } cx.restore(); };
      body(0, INK); body(L - 9, PINK);
      cx.beginPath(); cx.arc(x1, y1, 3.4, 0, 7); cx.fillStyle = "#0D1B2A"; cx.fill();
    }
    // le lanceur : le contour de son couloir s'anime quand une bille attend
    const wait = waiting(g), y = LANE.rest + BR + 3 + pull * 34;
    for (let i = 0; i < 6; i++) { const yy = y + 8 + ((622 - y - 8) * i) / 6; line(cx, [[340, yy], [352, yy + 4]], SOFT, 2); }
    cx.fillStyle = INK; cx.fillRect(339, y, 14, 7); cx.fillStyle = PINK; cx.fillRect(339, y, 14, 3);
    if (wait) {
      cx.beginPath(); cx.roundRect(337, 216, 21, 402, 10); cx.strokeStyle = PINK; cx.lineCap = "round"; const turn = 2 * 402, half = turn / 2;
      if (calm || pull > 0) { cx.lineWidth = 2.4; cx.stroke(); } else { cx.globalAlpha = 0.3 + 0.2 * Math.sin(clock * 4); cx.lineWidth = 2; cx.stroke(); for (const [len, al, lw] of [[130, 0.3, 2.2], [45, 1, 3]]) { cx.globalAlpha = al; cx.lineWidth = lw; cx.setLineDash([len, half - len]); cx.lineDashOffset = len - clock * 300; lit(cx, PINK, len === 45 ? 12 : 0, () => cx.stroke()); } cx.setLineDash([]); }
      cx.globalAlpha = 1;
      if (pull > 0) { const h = 300 * pull; const gr = cx.createLinearGradient(0, 550, 0, 250); gr.addColorStop(0, GREEN); gr.addColorStop(0.6, GOLD); gr.addColorStop(1, "#FF5C6C"); cx.globalAlpha = 0.5; cx.fillStyle = gr; cx.fillRect(341, 548 - h, 10, h); cx.globalAlpha = 1; }
    }
    // les billes, avec une petite traîne
    if (!calm) for (const p of ui.trail) { const k = 1 - (clock - p[2]) / 0.13; if (k > 0) { cx.globalAlpha = 0.22 * k; cx.fillStyle = INK; cx.beginPath(); cx.arc(p[0], p[1], BR * (0.5 + 0.4 * k), 0, 7); cx.fill(); } }
    cx.globalAlpha = 1;
    for (const b of g.balls) { const r = b.held ? BR * 0.75 : BR; lit(cx, "rgba(242,242,232,.7)", 8, () => { cx.beginPath(); cx.arc(b.x, b.y, r, 0, 7); cx.fillStyle = INK; cx.fill(); }); cx.fillStyle = "rgba(8,19,31,.25)"; cx.beginPath(); cx.arc(b.x, b.y, r, 0.1, 2.3); cx.fill(); cx.fillStyle = "#fff"; cx.beginPath(); cx.arc(b.x - 2.4, b.y - 2.6, 1.9, 0, 7); cx.fill(); }
    // une bille rendue si elle tombe tout de suite
    if (g.balls.length && !wait && t < g.saveUntil) { cx.globalAlpha = g.saveUntil - t < 2.5 ? 0.5 + 0.5 * Math.sin(clock * 12) : 1; cx.font = "800 11px Urbanist, sans-serif"; cx.fillStyle = GOLD; cx.fillText("BILLE PROTÉGÉE", MID, 606); cx.globalAlpha = 1; }
    for (const f of ui.floats) { const k = (clock - f.t) / 0.8; cx.globalAlpha = Math.max(0, 1 - k * k); cx.font = `900 ${f.size}px Urbanist, sans-serif`; cx.fillStyle = f.size > 15 ? GOLD : INK; cx.strokeStyle = COLORS.paper; cx.lineWidth = 3; cx.strokeText(f.text, f.x, f.y - k * 16); cx.fillText(f.text, f.x, f.y - k * 16); }
    cx.globalAlpha = 1; ui.floats = ui.floats.filter((f) => clock - f.t < 0.8);
  }
  return { size, draw, scale: () => scale };
}
