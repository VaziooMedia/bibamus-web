// ============================================================
// BibaRound : la commande envoyée à un Bibax par BibaPing (Mehdi, 2026-12-29 : « sur Bibamus (si le tiers a l'app Bibamus) pour qu'il puisse lui aussi avoir la commande
// sur son Bibamus/BibaRound, en mode édition »).
//
// Le message garde un texte lisible (« Commande BibaRound (7 consos) ») pour l'aperçu de la liste de BibaPing, les notifications et les versions de l'app qui ne connaissent pas
// encore les commandes. La commande elle-même voyage à côté, dans la colonne `payload` du message : un objet { kind, v, venue, lines }.
//
// Ce que le destinataire reçoit vient d'un autre compte : tout est relu et nettoyé ici avant d'être affiché ou gardé (types, longueurs, nombres, adresse des photos).
// ============================================================
import { SUPABASE_URL } from "./supabaseConfig.js";
import { loadVenuesByIds } from "./data/sharedDirectories.js";
import { askConfirm } from "./components/ConfirmDialog.jsx";

// Les cases de BibaRound sur le téléphone (BibaRoundScreen les lit à l'ouverture).
export const ORDER_STORAGE_KEY = "bibamus.bibaRound.v1";
export const VENUE_STORAGE_KEY = "bibamus.bibaRound.venue.v1";

export const ORDER_KIND = "biba_round_order";
const ORDER_VERSION = 1;
const MAX_LINES = 40;
// Plafond de la colonne côté base (voir la requête SQL) : au-delà, le message serait refusé.
const MAX_PAYLOAD_CHARS = 15000;

// Le lieu tel que BibaRound le garde : de quoi l'afficher et retrouver sa carte.
export const lightVenue = (v) => ({
  id: v.id,
  name: v.name,
  city: v.city || "",
  avatarEmoji: v.avatarEmoji || null,
  profilePhotoUrl: v.profilePhotoUrl || null,
  defaultCurrency: v.defaultCurrency || null,
});

const text = (value, max) => (typeof value === "string" ? value.trim().slice(0, max) : "");
const finite = (value, min, max) => (typeof value === "number" && Number.isFinite(value) && value >= min && value <= max ? value : null);

// Une photo ne s'affiche que si elle vient du stockage de Bibamus : l'adresse d'une image envoyée par un autre compte ne doit pas faire charger n'importe quel site.
const safePhotoUrl = (value) => (typeof value === "string" && value.startsWith(`${SUPABASE_URL}/storage/`) && value.length <= 600 ? value : null);

// Le nombre de consommations d'une commande.
export const orderCount = (lines) => lines.reduce((sum, l) => sum + l.qty, 0);

// Trier la commande à la main (Mehdi, 2026-12-29, 15:18) : la ligne `fromKey` prend la place de la ligne `toKey` (elle passe devant si elle monte, derrière si elle descend).
// Une clé inconnue, ou la même, rend la liste telle quelle (le même tableau).
export const moveLineTo = (lines, fromKey, toKey) => {
  const from = lines.findIndex((l) => l.key === fromKey);
  const to = lines.findIndex((l) => l.key === toKey);
  if (from === -1 || to === -1 || from === to) return lines;
  const next = [...lines];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
};

// Le texte lisible du message : « Commande BibaRound (7 consos) ».
export const orderMessageBody = (lines) => {
  const n = orderCount(lines);
  return `Commande BibaRound (${n} conso${n > 1 ? "s" : ""})`;
};

// La commande du téléphone → ce qui part dans le message. Renvoie { payload } ou { error }.
export function buildOrderPayload(lines, venue) {
  const payload = {
    kind: ORDER_KIND,
    v: ORDER_VERSION,
    venue: venue ? { id: venue.id, name: venue.name, city: venue.city || "", avatarEmoji: venue.avatarEmoji || null, defaultCurrency: venue.defaultCurrency || null } : null,
    lines: lines.map((l) => ({
      key: l.key,
      drinkId: l.drinkId || null,
      name: l.name,
      type: l.type || null,
      volumeCl: l.volumeCl ?? null,
      price: l.price ?? null,
      qty: l.qty,
      generic: !!l.generic,
      ...(l.currency ? { currency: l.currency } : {}),
      ...(l.manualPrice ? { manualPrice: true } : {}),
      photoUrl: l.photoUrl || null,
      avatarEmoji: l.avatarEmoji || null,
      ...(l.variantCode ? { variantCode: l.variantCode, variantName: l.variantName || null } : {}),
    })),
  };
  if (lines.length > MAX_LINES || JSON.stringify(payload).length > MAX_PAYLOAD_CHARS) return { error: "Cette commande est trop longue pour être envoyée." };
  return { payload };
}

// Ce qui arrive dans un message → { venue, lines } propres (lignes au format de BibaRound), ou null si ce n'est pas une commande lisible.
export function parseOrderPayload(payload) {
  if (!payload || typeof payload !== "object" || payload.kind !== ORDER_KIND || !Array.isArray(payload.lines)) return null;
  const byKey = new Map();
  for (const raw of payload.lines.slice(0, MAX_LINES)) {
    if (!raw || typeof raw !== "object") continue;
    const key = text(raw.key, 200);
    const name = text(raw.name, 160);
    const qty = Number.isInteger(raw.qty) && raw.qty > 0 && raw.qty <= 999 ? raw.qty : 0;
    if (!key || !name || !qty) continue;
    if (byKey.has(key)) {
      byKey.get(key).qty = Math.min(999, byKey.get(key).qty + qty);
      continue;
    }
    const variantCode = text(raw.variantCode, 80);
    byKey.set(key, {
      key,
      drinkId: text(raw.drinkId, 80) || null,
      name,
      type: text(raw.type, 60) || null,
      volumeCl: finite(raw.volumeCl, 0.01, 10000),
      price: finite(raw.price, 0, 100000),
      qty,
      generic: raw.generic === true,
      ...(raw.currency === "jeton" ? { currency: "jeton" } : {}),
      ...(raw.manualPrice === true ? { manualPrice: true } : {}),
      photoUrl: safePhotoUrl(raw.photoUrl),
      avatarEmoji: text(raw.avatarEmoji, 8) || null,
      ...(variantCode ? { variantCode, variantName: text(raw.variantName, 80) || null } : {}),
    });
  }
  const lines = [...byKey.values()];
  if (lines.length === 0) return null;
  const v = payload.venue;
  const venueId = v && typeof v === "object" ? text(v.id, 80) : "";
  const venueName = v && typeof v === "object" ? text(v.name, 160) : "";
  const venue = venueId && venueName ? { id: venueId, name: venueName, city: text(v.city, 120), avatarEmoji: text(v.avatarEmoji, 8) || null, profilePhotoUrl: null, defaultCurrency: v.defaultCurrency === "jeton" ? "jeton" : v.defaultCurrency ? "euro" : null } : null;
  return { venue, lines };
}

// La commande de mon téléphone, telle qu'elle est gardée : le nombre de lignes suffit à savoir si la liste est vide.
const currentOrderSize = () => {
  try {
    const parsed = JSON.parse(localStorage.getItem(ORDER_STORAGE_KEY) || "[]");
    return Array.isArray(parsed) ? parsed.length : 0;
  } catch {
    return 0;
  }
};

// « Ouvrir dans BibaRound » : la commande reçue prend la place de la mienne (après confirmation si la mienne n'est pas vide), avec son lieu, puis BibaRound s'ouvre, modifiable.
// Le lieu se relit dans la base pour avoir sa vraie photo et sa vraie monnaie ; hors connexion, celui du message suffit.
export async function openOrderInBibaRound(order) {
  if (currentOrderSize() > 0) {
    const ok = await askConfirm({ title: "Remplacer ta commande ?", message: "Ta liste actuelle sera remplacée par celle-ci.", confirmLabel: "Remplacer" });
    if (!ok) return false;
  }
  let venue = order.venue;
  if (venue) {
    try {
      const found = await loadVenuesByIds([venue.id]);
      if (found?.[0]) venue = lightVenue(found[0]);
    } catch {
      // On garde le lieu du message.
    }
  }
  try {
    localStorage.setItem(ORDER_STORAGE_KEY, JSON.stringify(order.lines));
    if (venue) localStorage.setItem(VENUE_STORAGE_KEY, JSON.stringify(venue));
  } catch {
    return false;
  }
  window.dispatchEvent(new CustomEvent("biba-round:open"));
  return true;
}
