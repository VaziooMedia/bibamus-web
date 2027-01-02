// The Pool Game : le dessin de la table, des billes et de la queue, sur un canevas (design « Néon » choisi par Mehdi, 2027-01-02). Règles et physique : pool.js ; doigts et pages : PoolPlay.jsx.
// Table presque noire, contour et poches vert fluo, bandes rose fluo, billes vertes et roses sans lueur, noire cerclée de jaune, queue blanche au bout rose. Quand c'est à moi de jouer, deux lumières roses font le tour de la colonne de la queue.
import { COLORS } from "./constants.js";
import { CORNER, FOOT, H, HEAD, POCKETS, R, SIDE, W, firstHit, legal } from "./pool.js";

const GREEN = COLORS.amber, PINK = COLORS.pinkFluo, INK = COLORS.ink, LINE = COLORS.paperAlt, GOLD = "#F2C94C", ROSE = "#FF7FB6", IVORY = "#F6F4EA";
export const hue = (id) => (id === 0 ? INK : id === 8 ? "#060B12" : id > 8 ? PINK : GREEN);
const K = 0.283, X0 = 29, Y0 = 28, VW = 390, VH = 634; // un millimètre, la place du tapis, et la taille du dessin
export const CUE = { x: 366, top: 80, len: 526, pull: 330 }; // la colonne de la queue, à droite
export const SPIN = { x: 366, y: 34, r: 18 }; // l'endroit où toucher la blanche
export const px = (x) => X0 + x * K;
export const py = (y) => Y0 + y * K;
export const unpx = (x) => (x - X0) / K;
export const unpy = (y) => (y - Y0) / K;
const calm = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const round = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); };

// Le numéro d'une bille, dessiné une fois puis lu pixel par pixel.
const glyphs = {};
function glyph(id) {
  if (glyphs[id]) return glyphs[id];
  const s = 40, c = document.createElement("canvas"); c.width = c.height = s;
  const g = c.getContext("2d"); g.font = `900 ${id > 9 ? 24 : 30}px Urbanist, sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(id, s / 2, s / 2 + 2);
  return (glyphs[id] = g.getImageData(0, 0, s, s).data);
}

// La table ne bouge pas : dessinée une fois par taille d'écran.
function paintTable(c, glow, logo) {
  const w = W * K, h = H * K, a = CORNER * K, m = SIDE * K;
  const lit = (color, blur, f) => { c.shadowColor = color; c.shadowBlur = blur * glow; f(); c.shadowBlur = 0; };
  lit("rgba(57,255,102,.75)", 30, () => { round(c, X0 - 18, Y0 - 18, w + 36, h + 36, 22); c.fillStyle = "#050B12"; c.fill(); c.strokeStyle = GREEN; c.lineWidth = 2.6; c.stroke(); });
  const g = c.createRadialGradient(X0 + w / 2, Y0 + h / 2, 30, X0 + w / 2, Y0 + h / 2, h * 0.6);
  g.addColorStop(0, "#0C1A29");
  g.addColorStop(1, "#060E18");
  c.fillStyle = g;
  c.fillRect(X0, Y0, w, h);
  c.strokeStyle = "rgba(57,255,102,.28)";
  c.lineWidth = 1.2;
  c.beginPath(); c.moveTo(X0, py(HEAD)); c.lineTo(X0 + w, py(HEAD)); c.stroke();
  c.beginPath(); c.arc(px(W / 2), py(HEAD), 34, 0, Math.PI); c.stroke();
  c.fillStyle = GREEN;
  c.globalAlpha = 0.5;
  for (const y of [HEAD, FOOT]) { c.beginPath(); c.arc(px(W / 2), py(y), 2.2, 0, 7); c.fill(); }
  if (logo.complete && logo.naturalWidth) {
    const lw = 190, lh = (lw * 462) / 1972;
    c.globalAlpha = 0.3;
    lit("rgba(57,255,102,.9)", 14, () => c.drawImage(logo, X0 + (w - lw) / 2, Y0 + (h - lh) / 2, lw, lh));
  }
  c.globalAlpha = 1;
  const edge = (x1, y1, x2, y2) => lit(PINK, 10, () => { c.strokeStyle = PINK; c.lineWidth = 2.4; c.lineCap = "round"; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); });
  for (const x of [X0, X0 + w]) { edge(x, Y0 + a, x, Y0 + h / 2 - m); edge(x, Y0 + h / 2 + m, x, Y0 + h - a); }
  for (const y of [Y0, Y0 + h]) edge(X0 + a, y, X0 + w - a, y);
  for (const [x, y, r] of POCKETS) { c.beginPath(); c.arc(px(x), py(y), r * K * 0.92, 0, 7); c.fillStyle = "#03070C"; c.fill(); lit(GREEN, 12, () => { c.strokeStyle = GREEN; c.lineWidth = 2; c.stroke(); }); }
}

// Un peintre par canevas. `ui` : { phase, clock, angle, pull, side, top, falls } (PoolPlay.jsx).
export function painter(cv) {
  const cx = cv.getContext("2d");
  let scale = 1, offX = 0, dpr = 1, table = null, sprites = {};
  const skin = Array.from({ length: 16 }, () => ({ m: [1, 0, 0, 0, 1, 0, 0, 0, 1], turned: true }));
  const logo = new Image();
  function size() {
    const b = cv.parentElement.getBoundingClientRect();
    if (!b.width || !b.height) return;
    dpr = Math.min(3, window.devicePixelRatio || 1);
    cv.width = b.width * dpr;
    cv.height = b.height * dpr;
    scale = Math.min(b.width / VW, b.height / VH);
    offX = (b.width - VW * scale) / 2;
    table = document.createElement("canvas");
    table.width = cv.width;
    table.height = cv.height;
    const t = table.getContext("2d");
    t.setTransform(scale * dpr, 0, 0, scale * dpr, offX * dpr, 0);
    paintTable(t, scale * dpr, logo);
    sprites = {};
  }
  logo.onload = size;
  logo.src = "/bibamus-logo.svg";
  // Où est le doigt, dans les mesures du dessin.
  const spot = (e) => { const b = cv.getBoundingClientRect(); return [(e.clientX - b.left - offX) / scale, (e.clientY - b.top) / scale]; };
  // La bille a avancé de dx, dy : elle tourne (`m` : ses trois axes).
  function roll(id, dx, dy) { // la bille a avancé de dx, dy : elle tourne
    const L = Math.hypot(dx, dy); if (L < 0.01) return;
    const t = L / R, c = Math.cos(t), s = Math.sin(t), ax = -dy / L, ay = dx / L, k = 1 - c, m = skin[id].m;
    const r = [c + ax * ax * k, ax * ay * k, ay * s, ax * ay * k, c + ay * ay * k, -ax * s, -ay * s, ax * s, c], n = [];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) n[i * 3 + j] = r[i * 3] * m[j] + r[i * 3 + 1] * m[3 + j] + r[i * 3 + 2] * m[6 + j];
    skin[id].m = n; skin[id].turned = true;
  }
  skin.forEach((_, i) => roll(i, (Math.random() - 0.5) * 50, (Math.random() - 0.5) * 50));
  // Une bille : chaque pixel est calculé d'après la façon dont elle a roulé.
  function sprite(b) {
    const s = b.id;
    let o = sprites[s];
    const D = Math.ceil(2 * R * K * scale * dpr) + 2;
    if (!o) { o = sprites[s] = { c: document.createElement("canvas"), old: true }; o.c.width = o.c.height = D; }
    const sk = skin[s];
    if (!o.old && !sk.turned) return o.c;
    o.old = false; sk.turned = false;
    const g = o.c.getContext("2d"), im = g.createImageData(D, D), d = im.data, m = sk.m, col = rgb(hue(s)), white = [246, 244, 234], r = D / 2 - 0.5, num = s ? glyph(s) : null;
    for (let y = 0; y < D; y++) for (let x = 0; x < D; x++) {
      const nx = (x - D / 2 + 0.5) / r, ny = (y - D / 2 + 0.5) / r, q = nx * nx + ny * ny;
      if (q > 1.06) continue;
      const nz = Math.sqrt(Math.max(0, 1 - q)), a = m[0] * nx + m[3] * ny + m[6] * nz, e = m[1] * nx + m[4] * ny + m[7] * nz, f = m[2] * nx + m[5] * ny + m[8] * nz;
      let p = s === 0 ? white : col;
      if (s === 0 && (Math.abs(f) > 0.975 || Math.abs(a) > 0.975)) p = [229, 50, 45]; // les points de la blanche montrent l'effet
      if (s && Math.abs(f) > 0.84) { p = white; const u = Math.round(((a * Math.sign(f)) / 0.5) * 20 + 20), v = Math.round((e / 0.5) * 20 + 20); if (u >= 0 && u < 40 && v >= 0 && v < 40 && num[(v * 40 + u) * 4 + 3] > 110) p = [20, 23, 28]; }
      // à plat, comme les dessins de Bibamus : un bord plus sombre et un petit reflet ; la noire a un cercle jaune
      const rim = s === 8 ? [242, 201, 76] : null, shade = nx * 0.45 + ny * 0.6 > 0.42 ? 0.74 : 1, glow = (nx + 0.42) ** 2 + (ny + 0.48) ** 2 < 0.03 ? 70 : 0, i = (y * D + x) * 4;
      if (rim && q > 0.74) p = rim;
      d[i] = p[0] * shade + glow;
      d[i + 1] = p[1] * shade + glow;
      d[i + 2] = p[2] * shade + glow;
      d[i + 3] = q > 0.94 ? Math.max(0, 255 * (1 - (Math.sqrt(q) - 0.97) * r * 0.5)) : 255;
    }
    g.putImageData(im, 0, 0);
    return o.c;
  }
  function draw(g, ui) {
      const { phase, clock, angle, pull, side, top } = ui;
    cx.setTransform(1, 0, 0, 1, 0, 0); cx.clearRect(0, 0, cv.width, cv.height); cx.drawImage(table, 0, 0);
    cx.setTransform(scale * dpr, 0, 0, scale * dpr, offX * dpr, 0);
    const c = g.balls[0], dx = Math.cos(angle), dy = Math.sin(angle), r = R * K, showAim = phase === "aim" || phase === "pull" || phase === "plan";
    const put = (b, x, y, s = 1) => { const sp = sprite(b), q = (sp.width / dpr / scale) * s; cx.drawImage(sp, x - q / 2, y - q / 2, q, q); };
    if (showAim) {
      const h = firstHit(g.balls, c.x, c.y, dx, dy), ok = h.id === null || legal(g, h.id);
      cx.strokeStyle = "rgba(255,255,255,.75)";
      cx.lineWidth = 1.4;
      cx.setLineDash([5, 4]);
      cx.beginPath();
      cx.moveTo(px(c.x) + dx * r, py(c.y) + dy * r);
      cx.lineTo(px(h.x) - dx * r, py(h.y) - dy * r);
      cx.stroke();
      cx.setLineDash([]);
      cx.strokeStyle = ok ? "#fff" : ROSE; cx.beginPath(); cx.arc(px(h.x), py(h.y), r, 0, 7); cx.stroke();
      if (!ok) { cx.lineWidth = 2; cx.beginPath(); cx.moveTo(px(h.x) - 4, py(h.y) - 4); cx.lineTo(px(h.x) + 4, py(h.y) + 4); cx.moveTo(px(h.x) + 4, py(h.y) - 4); cx.lineTo(px(h.x) - 4, py(h.y) + 4); cx.stroke(); }
      if (ok && h.id !== null) {
        const o = g.balls[h.id], full = dx * h.nx + dy * h.ny; // plus c'est plein, plus la bille touchée part loin
        cx.strokeStyle = GREEN;
        cx.lineWidth = 2;
        cx.beginPath();
        cx.moveTo(px(o.x) + h.nx * r, py(o.y) + h.ny * r);
        cx.lineTo(px(o.x) + h.nx * (r + 12 + 42 * full), py(o.y) + h.ny * (r + 12 + 42 * full));
        cx.stroke();
        const tx = dx - full * h.nx, ty = dy - full * h.ny;
        cx.strokeStyle = "rgba(255,255,255,.6)";
        cx.lineWidth = 1.4;
        cx.beginPath();
        cx.moveTo(px(h.x) + tx * r, py(h.y) + ty * r);
        cx.lineTo(px(h.x) + tx * (r + 34), py(h.y) + ty * (r + 34));
        cx.stroke();
      }
    }
    for (const f of ui.falls) { const k = Math.min(1, (clock - f.t) / 0.22); put(f, f.x + (px(POCKETS[f.p][0]) - f.x) * k, f.y + (py(POCKETS[f.p][1]) - f.y) * k, 1 - 0.45 * k); }
    ui.falls = ui.falls.filter((f) => clock - f.t < 0.24);
    cx.fillStyle = "rgba(0,0,0,.32)"; for (const b of g.balls) if (b.on) { cx.beginPath(); cx.arc(px(b.x) + 1.8, py(b.y) + 2.4, r, 0, 7); cx.fill(); }
    for (const b of g.balls) if (b.on) put(b, px(b.x), py(b.y));
    if (g.hand && phase === "aim") { const q = 15 + Math.sin(clock * 5) * 2; cx.strokeStyle = GOLD; cx.lineWidth = 2.2; cx.beginPath(); cx.arc(px(c.x), py(c.y), q, 0, 7); cx.stroke(); cx.fillStyle = GOLD; for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const ox = px(c.x) + ax * (q + 7), oy = py(c.y) + ay * (q + 7); cx.beginPath(); cx.moveTo(ox + ax * 3.5, oy + ay * 3.5); cx.lineTo(ox + ay * 3.5, oy + ax * 3.5); cx.lineTo(ox - ay * 3.5, oy - ax * 3.5); cx.fill(); } }
    const stick = (x, y, ang, len) => { // la queue, la pointe en x, y
      cx.save(); cx.translate(x, y); cx.rotate(ang);
      const gr = cx.createLinearGradient(0, 0, len, 0);
      gr.addColorStop(0, INK);
      gr.addColorStop(0.55, INK);
      gr.addColorStop(0.56, "#123322");
      gr.addColorStop(1, "#0B2016");
      cx.beginPath();
      cx.moveTo(0, -1.8);
      cx.lineTo(len, -4.2);
      cx.lineTo(len, 4.2);
      cx.lineTo(0, 1.8);
      cx.closePath();
      cx.fillStyle = gr;
      cx.fill();
      cx.fillStyle = PINK;
      cx.fillRect(0, -2, 9, 4);
      cx.fillStyle = GREEN;
      cx.fillRect(len * 0.56, -3.4, 3, 6.8);
      cx.restore();
    };
    if (showAim) stick(px(c.x) - dx * (r + 4 + pull * 62), py(c.y) - dy * (r + 4 + pull * 62), angle + Math.PI, 210);
    // à droite : la queue à tirer, et l'endroit où toucher la blanche
    const live = phase === "aim" || phase === "pull";
    cx.globalAlpha = live ? 1 : 0.35;
    round(cx, CUE.x - 17, CUE.top - 10, 34, CUE.len + 20, 17);
    cx.fillStyle = "#0D1B2A";
    cx.fill();
    cx.strokeStyle = phase === "pull" ? PINK : LINE;
    cx.lineWidth = 2;
    cx.stroke();
    if (phase === "aim") { // à toi de jouer : deux lumières font le tour de la queue
      const turn = 2 * (CUE.len + 20 - 34) + Math.PI * 34, half = turn / 2;
      cx.strokeStyle = PINK; cx.lineCap = "round";
      if (calm) cx.stroke();
      else {
        cx.globalAlpha = 0.3 + 0.2 * Math.sin(clock * 4); cx.stroke();
        for (const [len, a, lw] of [[150, 0.25, 2], [95, 0.45, 2.4], [45, 1, 3]]) { cx.globalAlpha = a; cx.lineWidth = lw; cx.setLineDash([len, half - len]); cx.lineDashOffset = len - clock * 330; if (len === 45) { cx.shadowColor = PINK; cx.shadowBlur = 12 * scale * dpr; } cx.stroke(); }
        cx.shadowBlur = 0; cx.setLineDash([]);
      }
      cx.globalAlpha = 1; cx.lineCap = "butt";
    }
    if (pull > 0) { const h = (CUE.len + 8) * pull; const gr = cx.createLinearGradient(0, CUE.top, 0, CUE.top + CUE.len); gr.addColorStop(0, GREEN); gr.addColorStop(0.6, GOLD); gr.addColorStop(1, "#FF5C6C"); round(cx, CUE.x - 13, CUE.top - 5, 26, h, 13); cx.fillStyle = gr; cx.globalAlpha *= 0.5; cx.fill(); cx.globalAlpha = live ? 1 : 0.35; }
    cx.save();
    round(cx, CUE.x - 16, CUE.top - 9, 32, CUE.len + 18, 16);
    cx.clip();
    stick(CUE.x, CUE.top + 10 + pull * CUE.pull, Math.PI / 2, CUE.len - 40);
    cx.restore();
    cx.beginPath();
    cx.arc(SPIN.x, SPIN.y, SPIN.r, 0, 7);
    cx.fillStyle = IVORY;
    cx.fill();
    cx.strokeStyle = LINE;
    cx.stroke();
    cx.beginPath();
    cx.arc(SPIN.x + side * 11, SPIN.y - top * 11, 3.6, 0, 7);
    cx.fillStyle = "#E5322D";
    cx.fill();
    cx.globalAlpha = 1;
  }
  return { size, draw, roll, spot, face: (id) => { skin[id].turned = true; } };
}
