// ============================================================
// Le ticket de BibaRound dessiné en image (PNG), pour le partager par le menu de partage du téléphone
// (WhatsApp, Messenger…). Une image n'est pas modifiable : c'est voulu (Mehdi, 2026-12-29, 12:09).
// Dessiné à la main sur un canvas, sans bibliothèque : le ticket est du texte, et c'est le même résultat
// sur iPhone, Android et ordinateur. La mise en page suit celle de la page du ticket (`BibaRoundScreen.jsx`).
// ============================================================
import { COLORS } from "./constants.js";
import { formatCount, formatDecimal } from "./utils.js";
import tokenPinkUrl from "./assets/brand/Bibamus App - Icon UI - Token Pink.svg";

const WIDTH = 390; // largeur logique d'un téléphone, comme la page du ticket, dessinée en 3x (1 170 px de large)
const SCALE = 3;
const MARGIN = 20; // la marge de la page du ticket
const BODY = "'Work Sans', sans-serif";
const DISPLAY = "'Urbanist', sans-serif";

const QTY_W = 40;
const PRICE_W = 58;
const COL_GAP = 8;

// Les polices du site se chargent à la demande : on attend celles du ticket avant de dessiner (sans elles, le canvas écrirait dans une police de secours).
async function loadFonts() {
  if (typeof document === "undefined" || !document.fonts?.load) return;
  try {
    // Sans réseau, le chargement d'une police peut traîner : on n'attend pas plus de 2 s (le ticket s'écrirait alors dans la police de secours).
    await Promise.race([
      Promise.all([
        document.fonts.load(`800 27px ${DISPLAY}`),
        document.fonts.load(`600 12px ${DISPLAY}`),
        document.fonts.load(`700 15px ${BODY}`),
        document.fonts.load(`800 13px ${BODY}`),
      ]),
      new Promise((resolve) => setTimeout(resolve, 2000)),
    ]);
  } catch {
    // Polices indisponibles : le ticket s'écrit dans la police de secours.
  }
}

async function loadTokenImage() {
  try {
    const img = new Image();
    img.src = tokenPinkUrl;
    await img.decode();
    return img;
  } catch {
    return null;
  }
}

// Des morceaux de texte (chacun sa police et sa couleur) posés à la suite, à la ligne quand il n'y a plus de place.
// Rend les lignes : [{ fragments: [{ text, font, color, x, w }] }].
function layoutRuns(ctx, runs, maxWidth) {
  const rows = [{ fragments: [], width: 0 }];
  for (const run of runs) {
    ctx.font = run.font;
    // Un morceau « insécable » (le volume : « 25 cl. ») passe à la ligne en entier, jamais coupé.
    const tokens = run.nowrap ? [run.text.match(/^\s*/)[0], run.text.trim()].filter(Boolean) : run.text.match(/\s+|\S+/g) || [];
    for (const token of tokens) {
      const w = ctx.measureText(token).width;
      let row = rows[rows.length - 1];
      const isSpace = /^\s+$/.test(token);
      if (row.width + w > maxWidth && row.fragments.length > 0 && !isSpace) {
        row = { fragments: [], width: 0 };
        rows.push(row);
      }
      if (isSpace && row.fragments.length === 0) continue; // pas d'espace en début de ligne
      row.fragments.push({ text: token, font: run.font, color: run.color, x: row.width, w });
      row.width += w;
    }
  }
  return rows;
}

// Un montant : le nombre, puis « € » deux fois plus petit (règle de l'app), ou le jeton rose. Rend sa largeur et de quoi le dessiner à une position donnée.
function amountPiece(ctx, value, currency, fontSize, tokenImg) {
  const numFont = `800 ${fontSize}px ${DISPLAY}`;
  if (currency === "jeton") {
    const n = Math.round(value * 10) / 10;
    const text = n % 1 === 0 ? formatCount(n) : n.toFixed(1);
    ctx.font = numFont;
    const tw = ctx.measureText(text).width;
    const icon = tokenImg ? Math.round(fontSize * 0.87) : 0;
    const gap = tokenImg ? 7 : 0;
    return {
      width: tw + gap + icon,
      draw: (x, baseline, color) => {
        ctx.font = numFont;
        ctx.fillStyle = color;
        ctx.fillText(text, x, baseline);
        if (tokenImg) ctx.drawImage(tokenImg, x + tw + gap, baseline - icon * 0.85, icon, icon);
      },
    };
  }
  const text = formatDecimal(value, 2);
  const euroFont = `600 ${fontSize * 0.5}px ${BODY}`;
  ctx.font = numFont;
  const tw = ctx.measureText(text).width;
  ctx.font = euroFont;
  const ew = ctx.measureText("€").width;
  const gap = fontSize * 0.25;
  return {
    width: tw + gap + ew,
    draw: (x, baseline, color) => {
      ctx.font = numFont;
      ctx.fillStyle = color;
      ctx.fillText(text, x, baseline);
      ctx.font = euroFont;
      ctx.fillStyle = COLORS.inkSoft;
      ctx.fillText("€", x + tw + gap, baseline);
    },
  };
}

const roundRect = (ctx, x, y, w, h, r) => {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
};

// title : le nom du lieu, ou null pour « BibaRound ».
// lines : [{ name, variantName, volumeText, qty, price (le total de la ligne, ou null), currency }].
// total : { price, currency } ou null.
export async function renderTicketImage({ title, lines, total }) {
  await loadFonts();
  const anyPrice = lines.some((l) => l.price != null);
  const needsToken = lines.some((l) => l.price != null && l.currency === "jeton") || (total && total.currency === "jeton");
  const tokenImg = needsToken ? await loadTokenImage() : null;
  const totalQty = lines.reduce((sum, l) => sum + l.qty, 0);

  const measureCanvas = document.createElement("canvas");
  const mctx = measureCanvas.getContext("2d");

  // Les largeurs : la carte, puis le cadre vert, puis la colonne du nom.
  const cardX = MARGIN;
  const cardW = WIDTH - 2 * MARGIN;
  const cardPadX = 18;
  const cardBorder = 3;
  const contentW = cardW - 2 * (cardBorder + cardPadX);
  const boxBorder = 2;
  const boxPadX = 16;
  const innerW = contentW - 2 * (boxBorder + boxPadX);
  const nameW = innerW - COL_GAP - QTY_W - (anyPrice ? COL_GAP + PRICE_W : 0);

  // Le titre : le nom du lieu (vert fluo), ou « Biba » blanc et « Round » vert fluo.
  const titleFont = `800 27px ${DISPLAY}`;
  const titleRuns = title ? [{ text: title, font: titleFont, color: COLORS.amber }] : [{ text: "Biba", font: titleFont, color: COLORS.chalkWhite }, { text: "Round", font: titleFont, color: COLORS.amber }];
  const titleRows = layoutRuns(mctx, titleRuns, contentW);
  const titleLineH = 33;

  // Les lignes : nom (puis point vert fluo et dérivé), puis le volume en vert fluo.
  const nameFont = `700 15px ${BODY}`;
  const rowH = 21;
  const laidLines = lines.map((l) => {
    const runs = [{ text: l.name, font: nameFont, color: COLORS.chalkWhite }];
    if (l.variantName) {
      runs.push({ text: " · ", font: nameFont, color: COLORS.amber });
      runs.push({ text: l.variantName, font: nameFont, color: COLORS.chalkWhite });
    }
    if (l.volumeText) runs.push({ text: ` ${l.volumeText}`, font: `800 13px ${BODY}`, color: COLORS.amber, nowrap: true });
    const rows = layoutRuns(mctx, runs, nameW);
    return { line: l, rows, height: rows.length * rowH };
  });
  const linesH = laidLines.reduce((sum, x) => sum + x.height, 0) + Math.max(0, laidLines.length - 1) * 5;

  // La hauteur de chaque bloc, de haut en bas.
  const subtitleH = 14 + 16; // le texte, puis 16 de marge
  const headerRowH = 20 + 16;
  const totalRowH = total ? 18 + 32 : 0;
  const boxPadY = 14;
  const boxH = boxBorder * 2 + boxPadY * 2 + headerRowH + linesH + totalRowH;
  const cardPadY = 20;
  const cardH = cardBorder * 2 + cardPadY * 2 + titleRows.length * titleLineH + 2 + subtitleH + boxH;
  const height = MARGIN * 2 + cardH;

  const canvas = document.createElement("canvas");
  canvas.width = WIDTH * SCALE;
  canvas.height = height * SCALE;
  const ctx = canvas.getContext("2d");
  ctx.scale(SCALE, SCALE);
  ctx.textBaseline = "alphabetic";

  // Le fond, la carte et son contour.
  ctx.fillStyle = COLORS.chalkBg;
  ctx.fillRect(0, 0, WIDTH, height);
  roundRect(ctx, cardX, MARGIN, cardW, cardH, 14);
  ctx.fillStyle = COLORS.chalkBgAlt;
  ctx.fill();
  roundRect(ctx, cardX + cardBorder / 2, MARGIN + cardBorder / 2, cardW - cardBorder, cardH - cardBorder, 12.5);
  ctx.strokeStyle = `${COLORS.chalkWhite}30`;
  ctx.lineWidth = cardBorder;
  ctx.stroke();

  const contentX = cardX + cardBorder + cardPadX;
  let y = MARGIN + cardBorder + cardPadY;

  // Titre et nombre de consos.
  for (const row of titleRows) {
    for (const f of row.fragments) {
      ctx.font = f.font;
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, contentX + f.x, y + 26);
    }
    y += titleLineH;
  }
  y += 2;
  ctx.globalAlpha = 0.55;
  ctx.font = `600 12px ${DISPLAY}`;
  ctx.fillStyle = COLORS.chalkWhite;
  ctx.fillText(`${totalQty} conso${totalQty > 1 ? "s" : ""}`, contentX, y + 11);
  ctx.globalAlpha = 1;
  y += subtitleH;

  // Le cadre vert.
  roundRect(ctx, contentX + boxBorder / 2, y + boxBorder / 2, contentW - boxBorder, boxH - boxBorder, 11);
  ctx.strokeStyle = COLORS.amber;
  ctx.lineWidth = boxBorder;
  ctx.stroke();
  const innerX = contentX + boxBorder + boxPadX;
  const qtyX = innerX + nameW + COL_GAP;
  const priceRight = innerX + innerW;
  y += boxBorder + boxPadY;

  // « TOTAL COMPTOIR × n ».
  ctx.globalAlpha = 0.8;
  ctx.font = `700 13px ${BODY}`;
  ctx.fillStyle = COLORS.chalkWhite;
  ctx.fillText("TOTAL COMPTOIR", innerX, y + 14);
  ctx.globalAlpha = 1;
  ctx.font = `800 15px ${DISPLAY}`;
  ctx.fillStyle = COLORS.amber;
  ctx.textAlign = "center";
  ctx.fillText(`× ${totalQty}`, qtyX + QTY_W / 2, y + 15);
  ctx.textAlign = "left";
  y += headerRowH;

  // Les lignes de la commande.
  laidLines.forEach((x, index) => {
    x.rows.forEach((row, r) => {
      const baseline = y + r * rowH + 15;
      for (const f of row.fragments) {
        ctx.font = f.font;
        ctx.fillStyle = f.color;
        ctx.fillText(f.text, innerX + f.x, baseline);
      }
    });
    const firstBaseline = y + 15;
    ctx.font = `800 13px ${DISPLAY}`;
    ctx.fillStyle = COLORS.chalkWhite;
    ctx.textAlign = "center";
    ctx.fillText(`× ${x.line.qty}`, qtyX + QTY_W / 2, firstBaseline);
    ctx.textAlign = "left";
    if (x.line.price != null) {
      const piece = amountPiece(ctx, x.line.price, x.line.currency, 15, tokenImg);
      piece.draw(priceRight - piece.width, firstBaseline, COLORS.amber);
    }
    y += x.height + (index < laidLines.length - 1 ? 5 : 0);
  });

  // Le total.
  if (total) {
    y += 18;
    ctx.font = `800 26px ${DISPLAY}`;
    ctx.fillStyle = COLORS.amber;
    ctx.fillText("Total", innerX, y + 26);
    const piece = amountPiece(ctx, total.price, total.currency, 26, tokenImg);
    piece.draw(priceRight - piece.width, y + 26, COLORS.amber);
  }

  return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), "image/png"));
}
