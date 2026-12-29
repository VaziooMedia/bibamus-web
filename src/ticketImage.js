// ============================================================
// Le ticket de BibaRound dessiné en image (PNG), pour le partager par le menu de partage du téléphone
// (WhatsApp, Messenger…). Une image n'est pas modifiable : c'est voulu (Mehdi, 2026-12-29, 12:09).
// Dessiné à la main sur un canvas, sans bibliothèque : le ticket est du texte, et c'est le même résultat
// sur iPhone, Android et ordinateur. La mise en page suit celle de la page du ticket (`BibaRoundScreen.jsx`) : sans grand cadre autour, le cadre vert pleine largeur,
// le lieu avec son rond-profil et son nom en blanc (Mehdi, 2026-12-29, 13:27 et 13:36 : « 2 - Oui », l'image suit la nouvelle page).
// ============================================================
import { COLORS } from "./constants.js";
import { BIBAMUS_MONOGRAM_PATH } from "./components/icons.jsx";
import { formatCount, formatDecimal } from "./utils.js";
import tokenPinkUrl from "./assets/brand/Bibamus App - Icon UI - Token Pink.svg";

const WIDTH = 390; // largeur logique d'un téléphone, comme la page du ticket, dessinée en 3x (1 170 px de large)
const SCALE = 3;
const MARGIN = 20; // la marge du haut et du bas
const SIDE = 12; // la marge de côté de la page du ticket (12 px depuis le 2026-12-29, 13:52 : « élargir le cadre du Total comptoir »)
const BODY = "'Work Sans', sans-serif";
const DISPLAY = "'Urbanist', sans-serif";

const AVATAR = 36; // le rond-profil du lieu : 32 + son trait de 2 px de chaque côté, comme sur la page
const AVATAR_GAP = 10;
const LINE_GAP = 24; // l'espace entre deux produits, comme sur la page (24 px depuis le 2026-12-29, 15:41 ; 18 px de 15:36 à 15:41 ; 12 px de 15:06 à 15:36 ; 5 px avant)
const DOT_W = 11; // le petit point vert fluo devant chaque produit (5 px) et son espace (6 px), comme sur la page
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
        document.fonts.load(`800 19px ${DISPLAY}`),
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

// La photo du lieu. `crossOrigin` : une photo qui ne l'autorise pas échoue à se charger (au lieu de rendre l'image impossible à fabriquer) ; on retombe alors sur l'émoji ou le monogramme.
// Pas plus de 2,5 s d'attente.
function loadPhoto(url) {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    const timer = setTimeout(() => resolve(null), 2500);
    img.onload = () => {
      clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      clearTimeout(timer);
      resolve(null);
    };
    img.src = url;
  });
}

// Le rond-profil du lieu, comme celui de la page : un rond de la couleur du trait, la photo plein cadre dedans, sinon l'émoji du lieu, sinon le monogramme Bibamus.
function drawAvatar(ctx, x, y, { photo, emoji }) {
  const r = AVATAR / 2;
  const cx = x + r;
  const cy = y + r;
  ctx.fillStyle = COLORS.paperAlt;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  if (photo) {
    const inner = r - 2;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, inner, 0, Math.PI * 2);
    ctx.clip();
    const scale = Math.max((inner * 2) / photo.width, (inner * 2) / photo.height);
    const w = photo.width * scale;
    const h = photo.height * scale;
    ctx.drawImage(photo, cx - w / 2, cy - h / 2, w, h);
    ctx.restore();
  } else if (emoji) {
    ctx.font = `${Math.round(32 * 0.42)}px ${BODY}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = COLORS.chalkWhite;
    ctx.fillText(emoji, cx, cy + 0.5);
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
  } else {
    const size = Math.round(32 * 0.58);
    ctx.save();
    ctx.translate(cx - size / 2, cy - size / 2);
    ctx.scale(size / 1254, size / 1254);
    ctx.fillStyle = COLORS.amber;
    ctx.fill(new Path2D(BIBAMUS_MONOGRAM_PATH), "evenodd");
    ctx.restore();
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
// avatar : { photoUrl, emoji } pour le rond-profil du lieu, ou null sans lieu (pas de rond).
// lines : [{ name, variantName, volumeText, qty, price (le total de la ligne, ou null), currency }].
// total : { price, currency } ou null.
export async function renderTicketImage({ title, lines, total, avatar = null }) {
  await loadFonts();
  const photo = avatar?.photoUrl ? await loadPhoto(avatar.photoUrl) : null;
  const anyPrice = lines.some((l) => l.price != null);
  const needsToken = lines.some((l) => l.price != null && l.currency === "jeton") || (total && total.currency === "jeton");
  const tokenImg = needsToken ? await loadTokenImage() : null;
  const totalQty = lines.reduce((sum, l) => sum + l.qty, 0);

  const measureCanvas = document.createElement("canvas");
  const mctx = measureCanvas.getContext("2d");

  // Les largeurs : le cadre vert prend toute la largeur (plus de grand cadre autour du ticket), puis la colonne du nom.
  const contentW = WIDTH - 2 * SIDE;
  const boxBorder = 2;
  const boxPadX = 16;
  const innerW = contentW - 2 * (boxBorder + boxPadX);
  const nameColW = innerW - COL_GAP - QTY_W - (anyPrice ? COL_GAP + PRICE_W : 0);
  const nameW = nameColW - DOT_W;

  // L'en-tête : le rond-profil du lieu (s'il y en a un), puis son nom en blanc (ou « Biba » blanc et « Round » vert fluo) et « N consos » dessous.
  const avatarSpace = avatar ? AVATAR + AVATAR_GAP : 0;
  const titleFont = `800 19px ${DISPLAY}`;
  const titleRuns = title ? [{ text: title, font: titleFont, color: COLORS.chalkWhite }] : [{ text: "Biba", font: titleFont, color: COLORS.chalkWhite }, { text: "Round", font: titleFont, color: COLORS.amber }];
  const titleRows = layoutRuns(mctx, titleRuns, contentW - avatarSpace);
  const titleLineH = 22;
  const countH = 14;
  const textBlockH = titleRows.length * titleLineH + 2 + countH;
  const headerH = Math.max(avatar ? AVATAR : 0, textBlockH);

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
  const linesH = laidLines.reduce((sum, x) => sum + x.height, 0) + Math.max(0, laidLines.length - 1) * LINE_GAP;

  // La hauteur de chaque bloc, de haut en bas.
  // Comme sur la page (Mehdi, 2026-12-29, 15:41 : « 1 - B ») : la bande « TOTAL COMPTOIR × n » en haut et la bande « Total » en bas ont un fond bleu plus clair ;
  // les produits restent sur le fond normal, entre les deux, avec 20 px d'air en haut et en bas.
  const headBandH = 41;
  const totalBandH = total ? 51 : 0;
  const linesPadY = 20;
  const boxH = boxBorder * 2 + headBandH + linesPadY * 2 + linesH + totalBandH;
  const height = MARGIN * 2 + headerH + 14 + boxH;

  const canvas = document.createElement("canvas");
  canvas.width = WIDTH * SCALE;
  canvas.height = height * SCALE;
  const ctx = canvas.getContext("2d");
  ctx.scale(SCALE, SCALE);
  ctx.textBaseline = "alphabetic";

  // Le fond.
  ctx.fillStyle = COLORS.chalkBg;
  ctx.fillRect(0, 0, WIDTH, height);

  const contentX = SIDE;
  let y = MARGIN;

  // Le rond-profil, le nom du lieu et le nombre de consos.
  if (avatar) drawAvatar(ctx, contentX, y + (headerH - AVATAR) / 2, { photo, emoji: avatar.emoji || null });
  let ty = y + (headerH - textBlockH) / 2;
  for (const row of titleRows) {
    for (const f of row.fragments) {
      ctx.font = f.font;
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, contentX + avatarSpace + f.x, ty + 17);
    }
    ty += titleLineH;
  }
  ty += 2;
  ctx.globalAlpha = 0.55;
  ctx.font = `600 12px ${DISPLAY}`;
  ctx.fillStyle = COLORS.chalkWhite;
  ctx.fillText(`${totalQty} conso${totalQty > 1 ? "s" : ""}`, contentX + avatarSpace, ty + 11);
  ctx.globalAlpha = 1;
  y += headerH + 14;

  // Les deux bandes sur fond plus clair, rognées aux coins arrondis du cadre.
  const boxTop = y;
  ctx.save();
  roundRect(ctx, contentX + boxBorder, boxTop + boxBorder, contentW - 2 * boxBorder, boxH - 2 * boxBorder, 10);
  ctx.clip();
  ctx.fillStyle = COLORS.surfaceAlt;
  ctx.fillRect(contentX + boxBorder, boxTop + boxBorder, contentW - 2 * boxBorder, headBandH);
  if (total) ctx.fillRect(contentX + boxBorder, boxTop + boxH - boxBorder - totalBandH, contentW - 2 * boxBorder, totalBandH);
  ctx.restore();

  // Le cadre vert.
  roundRect(ctx, contentX + boxBorder / 2, boxTop + boxBorder / 2, contentW - boxBorder, boxH - boxBorder, 11);
  ctx.strokeStyle = COLORS.amber;
  ctx.lineWidth = boxBorder;
  ctx.stroke();
  const innerX = contentX + boxBorder + boxPadX;
  const qtyX = innerX + nameColW + COL_GAP;
  const priceRight = innerX + innerW;
  y += boxBorder;

  // « TOTAL COMPTOIR × n », dans la bande du haut.
  const headTop = y + 12;
  ctx.globalAlpha = 0.8;
  ctx.font = `700 13px ${BODY}`;
  ctx.fillStyle = COLORS.chalkWhite;
  ctx.fillText("TOTAL COMPTOIR", innerX, headTop + 14);
  ctx.globalAlpha = 1;
  ctx.font = `800 15px ${DISPLAY}`;
  ctx.fillStyle = COLORS.amber;
  ctx.textAlign = "center";
  ctx.fillText(`× ${totalQty}`, qtyX + QTY_W / 2, headTop + 15);
  ctx.textAlign = "left";
  y += headBandH + linesPadY;

  // Les lignes de la commande.
  laidLines.forEach((x, index) => {
    x.rows.forEach((row, r) => {
      const baseline = y + r * rowH + 15;
      for (const f of row.fragments) {
        ctx.font = f.font;
        ctx.fillStyle = f.color;
        ctx.fillText(f.text, innerX + DOT_W + f.x, baseline);
      }
    });
    const firstBaseline = y + 15;
    // Le petit point vert fluo devant le produit, sur la première ligne.
    ctx.fillStyle = COLORS.amber;
    ctx.beginPath();
    ctx.arc(innerX + 2.5, firstBaseline - 4.5, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = `800 13px ${DISPLAY}`;
    ctx.fillStyle = COLORS.chalkWhite;
    ctx.textAlign = "center";
    ctx.fillText(`× ${x.line.qty}`, qtyX + QTY_W / 2, firstBaseline);
    ctx.textAlign = "left";
    if (x.line.price != null) {
      const piece = amountPiece(ctx, x.line.price, x.line.currency, 15, tokenImg);
      piece.draw(priceRight - piece.width, firstBaseline, COLORS.amber);
    }
    y += x.height + (index < laidLines.length - 1 ? LINE_GAP : 0);
  });

  // Le total, dans la bande du bas.
  if (total) {
    const totalBaseline = boxTop + boxH - boxBorder - totalBandH + 35;
    ctx.font = `800 26px ${DISPLAY}`;
    ctx.fillStyle = COLORS.amber;
    ctx.fillText("Total", innerX, totalBaseline);
    const piece = amountPiece(ctx, total.price, total.currency, 26, tokenImg);
    piece.draw(priceRight - piece.width, totalBaseline, COLORS.amber);
  }

  return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), "image/png"));
}
