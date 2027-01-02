// ============================================================
// BarLife, ta propre bière (demandes de Mehdi, 2027-01-02, 01:07 et 01:17 ; règles dans docs/JEU-DU-BAR.md). Calcul pur, comme barLife.js : aucune horloge lue ici.
//
// Débloquée au stade « Group ». Une marque (nom définitif, dessin), puis des styles. Chaque style a sa canette OU sa bouteille, choisie une fois.
// On paie un brassin d'avance, il cuve BREW_HOURS heures, puis il se vend tout seul dans les bars du groupe (pas au bar à trois) pendant 1, 3 ou 7 jours.
// Les ventes sont une part des ventes de chaque bar (BEER_SHARE) : la bière aide les bars, elle ne les remplace pas. Elles sont fixées au lancement : ce qui est annoncé est tenu.
// Équilibre calculé : une bière rapporte environ 7 % de plus au groupe ; trois styles en vente et les huit styles créés, environ la moitié de plus.
// ============================================================
const HOUR = 3600 * 1000;
export const BREW_HOURS = 24;
export const BEER_SHARE = 0.1;
export const STYLE_BOOST = 0.5; // le style plaît à un public du quartier
export const PACK_BOOST = 0.1; // la canette ou la bouteille aussi
export const RANGE_BOOST = 0.1; // par style créé en plus du premier, pour toute la marque
export const TAPS = 3; // styles en cuve ou en vente en même temps
export const BEER_PRICE = 5000; // le 1er style ; le 2e coûte 2 fois plus, le 3e 3 fois…
// Un brassin : sa durée de vente, et son prix en part des ventes attendues sans aucun bonus.
export const BATCHES = { 1: 0.6, 3: 0.55, 7: 0.5 };
export const STYLES = [
  { id: "blonde", name: "Blonde", people: ["students", "regulars", "supporters"], color: "#F0B93A" },
  { id: "amber", name: "Ambrée", people: ["regulars", "seniors"], color: "#C8642B" },
  { id: "triple", name: "Triple", people: ["tourists", "colleagues"], color: "#E8A33A" },
  { id: "brown", name: "Brune", people: ["tourists", "seniors", "teachers"], color: "#7A4526" },
  { id: "ipa", name: "IPA", people: ["colleagues", "athletes"], color: "#E39A2D" },
  { id: "black", name: "Black", people: ["travellers", "athletes"], color: "#4A3836" },
  { id: "fruit", name: "Fruitée", people: ["students", "travellers"], color: "#D8356B" },
  { id: "zero", name: "Sans alcool", people: ["families", "travellers"], color: "#F6D77A" },
];
export const STYLE = Object.fromEntries(STYLES.map((s) => [s.id, s]));
export const PACKS = {
  can: { name: "Canette", people: ["students", "athletes", "travellers", "colleagues", "supporters"] },
  bottle: { name: "Bouteille", people: ["tourists", "regulars", "families", "seniors", "teachers"] },
};
export const SHAPES = ["shield", "round", "oval", "square"];
export const DRAWINGS = ["moon", "star", "hop", "crown", "mountain", "bolt", "anchor", "cat"];
export const LABEL_COLORS = ["#1F4E8C", "#B3262E", "#1E6B45", "#5B2F6E", "#C8642B", "#FFF1D6", "#10161F"];
export const DRAWING_COLORS = ["#F2C94C", "#FFF1D6", "#39FF66", "#EF007C", "#5FB2E2", "#FF8A3D", "#10161F"];

export const styleOf = (beer, id) => (beer ? beer.styles.find((s) => s.id === id) : null) || null;
export const stylePrice = (beer) => BEER_PRICE * ((beer ? beer.styles.length : 0) + 1);
export const rangeBoost = (beer) => RANGE_BOOST * Math.max(0, (beer ? beer.styles.length : 1) - 1);
const endOf = (b) => b.from + b.days * 24 * HOUR;
// Où en est un style : en cuve (`brewing`), en vente (`selling`), ou rien.
export const brewing = (s, now) => s.batches.find((b) => b.from > now) || null;
export const selling = (s, now) => s.batches.find((b) => b.from <= now && now < endOf(b)) || null;
export const timeLeft = (b, now) => (b.from > now ? b.from - now : Math.max(0, endOf(b) - now));
export const onTap = (beer, now) => (beer ? beer.styles.filter((s) => brewing(s, now) || selling(s, now)).length : 0);
// Un brassin à la fois en cuve par style ; on peut préparer le suivant pendant que le premier se vend.
export const canBrew = (beer, s, now) => !brewing(s, now) && (!!selling(s, now) || onTap(beer, now) < TAPS);
const sold = (b, now) => Math.floor((Object.values(b.by).reduce((n, r) => n + r, 0) * Math.min(b.days * 24 * HOUR, Math.max(0, now - b.from))) / HOUR);
export const beerPending = (beer, now) => (beer ? beer.styles.reduce((n, s) => n + s.batches.reduce((m, b) => m + Math.max(0, sold(b, now) - b.got), 0), 0) : 0);
// Ce que la bière rapporte par heure en ce moment : tout le groupe, ou un seul bar.
export const beerRate = (beer, now, barId = null) => (beer ? beer.styles.reduce((n, s) => { const b = selling(s, now); return n + (b ? (barId ? b.by[barId] || 0 : Object.values(b.by).reduce((m, r) => m + r, 0)) : 0); }, 0) : 0);

// `bars` : [{ id, sales, people }], les bars du groupe. Rend les ventes par heure de chaque bar, avec leurs bonus.
export function beerSales(beer, style, pack, bars) {
  const range = rangeBoost(beer);
  return bars.map((b) => {
    const likes = b.people.filter((p) => STYLE[style].people.includes(p));
    const packs = b.people.filter((p) => PACKS[pack].people.includes(p));
    const pct = (likes.length ? STYLE_BOOST : 0) + (packs.length ? PACK_BOOST : 0);
    return { id: b.id, people: likes, pack: packs.length > 0, pct: Math.round(pct * 100), rate: Math.max(1, Math.round(b.sales * BEER_SHARE * (1 + pct) * (1 + range))) };
  });
}
// Le prix ne dépend pas du style : bien le choisir est tout le bénéfice.
export const batchPrice = (bars, days) => Math.max(10, Math.round((bars.reduce((n, b) => n + b.sales, 0) * BEER_SHARE * 24 * days * BATCHES[days]) / 10) * 10);
export const newBatch = (s, list, days, price, now) => ({ from: Math.max(now + BREW_HOURS * HOUR, ...s.batches.map(endOf)), days, by: Object.fromEntries(list.map((b) => [b.id, b.rate])), paid: price, got: 0 });
// Encaisse tout ce qui est vendu ; un brassin fini et encaissé disparaît, il reste dans les totaux du style.
export function takeBeer(beer, now) {
  const got = beerPending(beer, now);
  return { got, beer: !beer ? beer : { ...beer, styles: beer.styles.map((s) => ({ ...s, batches: s.batches.map((b) => ({ ...b, got: Math.max(b.got, sold(b, now)) })).filter((b) => now < endOf(b)) })) } };
}

const cleanStyle = (s) => ({ bg: LABEL_COLORS.includes(s.bg) ? s.bg : LABEL_COLORS[0], fg: DRAWING_COLORS.includes(s.fg) ? s.fg : DRAWING_COLORS[0] });
// Relit la bière d'une partie enregistrée (ou d'une visite) ; null si elle n'existe pas ou est illisible.
export function readBeer(raw, now, clean) {
  if (!raw || typeof raw !== "object" || !clean(raw.name) || !Array.isArray(raw.styles)) return null;
  const seen = new Set();
  const styles = raw.styles.filter((s) => s && STYLE[s.id] && PACKS[s.pack] && !seen.has(s.id) && seen.add(s.id)).map((s) => ({
    id: s.id, pack: s.pack, ...cleanStyle(s), made: Number.isInteger(s.made) && s.made > 0 ? s.made : 0,
    batches: (Array.isArray(s.batches) ? s.batches : []).filter((b) => b && Number.isFinite(b.from) && b.from <= now + 9 * 24 * HOUR && BATCHES[b.days] && b.by && typeof b.by === "object").slice(-2).map((b) => ({
      from: b.from, days: b.days, by: Object.fromEntries(Object.entries(b.by).filter(([, r]) => Number.isFinite(r) && r > 0)), paid: Number.isFinite(b.paid) ? Math.max(0, b.paid) : 0, got: Number.isFinite(b.got) ? Math.max(0, b.got) : 0,
    })),
  }));
  return styles.length ? { name: clean(raw.name), shape: SHAPES.includes(raw.shape) ? raw.shape : SHAPES[0], icon: DRAWINGS.includes(raw.icon) ? raw.icon : DRAWINGS[0], styles } : null;
}
