// ============================================================
// BibaRound : la prise de commande rapide d'une tournée (décidé par Mehdi, 2026-12-28).
//
// Un bloc-note, sans salon, sans compte à inviter et sans noms de personnes : on cherche une boisson dans BibAtlas (le répertoire global),
// on règle son volume, on l'ajoute, et la liste dit « 3 × Jupiler 25 cl, 2 × Coca-Cola 33 cl », à lire au comptoir. Au retour avec les verres,
// chacun reconnaît le sien : il n'y a rien d'autre à noter.
//
// Deuxième étape (« 3 oui » de Mehdi, 2026-12-28) : un lieu se choisit, sans y être obligé (recherche, ou les lieux proches de soi). Sa carte boissons a SA PAGE
// (Mehdi, 2026-12-28 : « La carte de l'établissement doit se trouver sur une page. Sinon c'est elle qui prend absolument toute la place de la page de commande ») :
// pastilles de catégories, un seul bloc par produit avec ses volumes en pastilles (comme dans BibaSolo et BibaRoom), un + qui ajoute le verre, et le total de la
// commande quand tous ses verres ont un prix. Sans lieu, rien ne change. Les prix appartiennent au lieu : retirer ou changer de lieu les enlève de la commande
// (les verres restent).
//
// Les favoris (Mehdi, 2026-12-28 : « On doit aussi pouvoir mettre un produit en favoris pour les prochaines commandes » ; « c'est vraiment les favoris d'une commande, pour y
// avoir accès facilement à la prochaine commande. Après la soirée, ces favoris n'ont plus lieu d'être ») : une étoile sur une ligne de la commande garde ce produit à ce volume
// pour la soirée ; la page « Favoris » (l'étoile à droite du champ de recherche) les remet dans la commande d'un appui, au prix de la carte du lieu quand il y en a un.
// Les favoris s'effacent d'eux-mêmes une fois la soirée finie (voir eveningKey).
//
// Le ticket (Mehdi, 2026-12-29 : « un bouton « générer le ticket ». Lorsque la commande est complète, on doit pouvoir la valider. Attention qu'elle doit rester éditable au cas
// où qqun se rajoute à la commande en dernière minute. Une fois le ticket validé (la commande reçue), la liste se remet à zéro ») : « Générer le ticket » ouvre une page de
// récapitulatif, dans l'esprit du ticket d'une tournée de salon (« Modifier » en haut, bloc « Total comptoir »). La commande n'est pas figée : « Modifier » la rouvre telle quelle.
// « Valider le ticket » (la commande est reçue) remet la liste à zéro, sans confirmation (le lieu et les favoris restent).
//
// La commande, le lieu et les favoris se gardent sur le téléphone (localStorage) ; rien n'est envoyé à la base de données, rien ne va dans les statistiques.
// ============================================================
import React, { useState, useEffect, useRef, useMemo } from "react";
import { COLORS, MENU_CATEGORIES } from "../constants.js";
import { NavIcon, TokenPinkIcon } from "./icons.jsx";
import { PageHeader, PrimaryButton, EntityAvatar, MoneyAmount } from "./ui.jsx";
import { CategoryPill } from "./PillTabs.jsx";
import { NearbyVenueSuggestions } from "./NearbyVenueSuggestions.jsx";
import {
  drinkTypeLabel,
  volumeUnit,
  formatQuantity,
  flattenMenu,
  resolveMenuItem,
  venueMenuWithFiches,
  makeSearchMatcher,
  entityNames,
} from "../utils.js";
import { searchDrinks, searchVenues, loadVenuesByIds, loadGenericDrinks } from "../data/sharedDirectories.js";
import genericIconUrl from "../assets/brand/generic-icon-green.svg";
import { useTargetedDrinks } from "../hooks/useTargetedDrinks.js";
import { useBeerDerivatives } from "../hooks/useBeerDerivatives.js";
import { BeerDerivativePills } from "./BeerDerivativePills.jsx";
import { drinkLabel, isShotEntry, volumeAfterVariantChange } from "../beerDerivatives.js";
import { askConfirm } from "./ConfirmDialog.jsx";
import { renderTicketImage } from "../ticketImage.js";
import { canShareImageFile, shareImageFile } from "../shareEntity.js";
import { notify } from "./MessageToast.jsx";
import { NewConversationScreen } from "./NewConversationScreen.jsx";
import { DrinkName } from "./BibaRoundOrderCard.jsx";
import { openDirectConversation, sendMessage } from "../data/messaging.js";
import { ORDER_STORAGE_KEY, VENUE_STORAGE_KEY as ORDER_VENUE_STORAGE_KEY, lightVenue, buildOrderPayload, orderMessageBody, moveLineTo } from "../bibaRoundOrder.js";
import { useLongPressReorder } from "../hooks/useLongPressReorder.js";
import bibaPingIconUrl from "../assets/brand/bibaping.svg";

const STORAGE_KEY = ORDER_STORAGE_KEY;
const VENUE_STORAGE_KEY = ORDER_VENUE_STORAGE_KEY;
const FAVORITES_STORAGE_KEY = "bibamus.bibaRound.favorites.v1";
const LAST_ORDER_STORAGE_KEY = "bibamus.bibaRound.lastOrder.v1";

// La commande gardée sur cet appareil : une ligne par produit et par volume (et par prix quand elle vient d'une carte). Une valeur illisible ou absente = commande vide.
// La dernière commande (celle du dernier ticket validé) se lit de la même façon, dans sa propre case.
function loadLines(storageKey = STORAGE_KEY) {
  try {
    const parsed = JSON.parse(localStorage.getItem(storageKey) || "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((l) => l && typeof l.key === "string" && typeof l.name === "string" && Number.isInteger(l.qty) && l.qty > 0);
  } catch {
    return [];
  }
}

// Le lieu gardé sur cet appareil : de quoi l'afficher et le retrouver (la carte se relit à l'ouverture). Une valeur illisible ou absente = pas de lieu.
function loadVenue() {
  try {
    const parsed = JSON.parse(localStorage.getItem(VENUE_STORAGE_KEY) || "null");
    return parsed && typeof parsed.id === "string" && typeof parsed.name === "string" ? parsed : null;
  } catch {
    return null;
  }
}

// La soirée d'un moment : le jour, mais qui ne change qu'à 6 h du matin (à 2 h, on est encore dans la soirée d'hier). Un favori ne vaut que pour la soirée où on l'a mis.
const EVENING_ENDS_AT_HOUR = 6;
const eveningKey = (date = new Date()) => {
  const d = new Date(date.getTime() - EVENING_ENDS_AT_HOUR * 3600 * 1000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

// Les favoris de la soirée gardés sur cet appareil : un produit à un volume (clé « produit|volume », comme une ligne de la commande), du plus récent au plus ancien.
// Ceux d'une soirée passée sont abandonnés à l'ouverture. Une valeur illisible ou absente = aucun favori.
function loadFavorites() {
  try {
    const parsed = JSON.parse(localStorage.getItem(FAVORITES_STORAGE_KEY) || "[]");
    if (!Array.isArray(parsed)) return [];
    const tonight = eveningKey();
    return parsed.filter((f) => f && typeof f.key === "string" && typeof f.drinkId === "string" && typeof f.name === "string" && f.evening === tonight);
  } catch {
    return [];
  }
}

// La clé d'un favori à partir de celle d'une ligne : le produit et le volume, sans le prix de la carte.
const favoriteKeyOfLineKey = (key) => key.split("|").slice(0, 2).join("|");
// Un produit du répertoire se met en favori, un produit générique aussi (Mehdi, 2026-12-29 : « les produits générique ne peuvent pas être mis en Favoris […] Ça devrait être le cas »).
const canFavorite = (l) => !!l.drinkId;


// Le volume ne se demande et ne s'affiche que pour les Bières & Cidres (Mehdi, 2026-12-29 : « on ne devrait garder le volume que pour la catégorie Bières & Cidres. Dans un lieu,
// une bière peut avoir plusieurs volumes. Ce qui n'est pas le cas pour un vin ou un soft par exemple […] Affiche juste le volume des bières et cidres »).
const hasVolume = (type) => drinkTypeLabel(type) === "Bières & Cidres";
const volumeLabel = (cl, type) => (cl != null && hasVolume(type) ? ` ${formatQuantity(cl)} ${volumeUnit(type)}` : "");
// Le favori d'une ligne : le produit et son volume pour une bière ou un cidre, le produit seul pour le reste (Mehdi, 2026-12-29, 09:49 : le volume n'a pas lieu d'être hors bières,
// « cela ne change rien au prix » : un favori de soft ou de vin retrouve donc le prix de la carte, que le verre vienne de BibAtlas ou de la carte du lieu).
const favoriteKeyOfLine = (l) => (hasVolume(l.type) ? favoriteKeyOfLineKey(l.key) : `${l.key.split("|")[0]}|`);
// Le dérivé (Mazout, Tango, Coca…) d'un produit se glisse dans la partie « produit » de la clé de la ligne : « produit::codeDérivé|volume|prix » (comme l'identifiant d'un verre dans
// BibaRoom). Les lignes et les favoris d'un même produit à deux dérivés sont donc deux lignes, deux favoris ; sans dérivé, la clé est celle d'avant.
const variantKeyPart = (id, code) => (code ? `${id}::${code}` : id);
// Volume saisi (virgule ou point) → nombre de cl, ou null si vide ou illisible.
const parseVolume = (raw) => {
  const n = parseFloat(String(raw).replace(",", "."));
  return Number.isFinite(n) && n > 0 ? n : null;
};

// Le volume habituel de la fiche produit (côté Gestion) s'il est connu, sinon vide.
const defaultVolumeText = (drink) => {
  const n = Number(drink?.defaultVolumeCl);
  return Number.isFinite(n) && n > 0 ? String(n) : "";
};

// Une ligne de la commande vient de BibAtlas (clé « produit|volume », sans prix) ou de la carte d'un lieu (clé « produit|volume|prix » : le même produit
// au même volume mais à un autre prix, un fût et une bouteille par exemple, reste une autre ligne). Un prix de 0 ou absent = prix inconnu.
const priceOf = (d) => (Number(d?.price) > 0 ? Number(d.price) : null);
const menuLineKey = (d, variantCode = null) => {
  const base = `${variantKeyPart(d.sourceDrinkId || d.id, variantCode)}|${d.volumeCl ?? ""}`;
  const price = priceOf(d);
  return price != null ? `${base}|${price}` : base;
};

// Retire les prix de la carte des lignes (le lieu est retiré ou change) : deux lignes qui ne se distinguaient que par leur prix n'en font plus qu'une.
const withoutPrices = (lines) =>
  lines.reduce((acc, l) => {
    // Un prix tapé à la main appartient à la ligne, pas au lieu : il reste.
    if (l.manualPrice) {
      acc.push(l);
      return acc;
    }
    const key = l.key.split("|").slice(0, 2).join("|");
    const same = acc.find((x) => x.key === key);
    if (same) same.qty += l.qty;
    else acc.push({ ...l, key, price: null });
    return acc;
  }, []);

// La monnaie d'un prix : « jeton » ou « euro » (tout le reste, y compris pas de monnaie du tout, est l'euro).
const currencyOf = (c) => (c === "jeton" ? "jeton" : "euro");
// Un prix saisi (virgule ou point) → nombre positif, ou null si vide ou illisible. Deux décimales en euros, une en jetons.
const parsePrice = (raw, unit) => {
  const n = parseFloat(String(raw).replace(",", "."));
  if (!Number.isFinite(n) || n <= 0) return null;
  const r = unit === "jeton" ? Math.round(n * 10) / 10 : Math.round(n * 100) / 100;
  return r > 0 ? r : null;
};

// La catégorie d'un produit générique (un produit du répertoire BibAtlas) : son type, dans les catégories de la carte.
const genericCategoryOf = (d) => {
  const c = drinkTypeLabel(d.type);
  return MENU_CATEGORIES.includes(c) ? c : "Non classé";
};
const categoryOf = (d) => (MENU_CATEGORIES.includes(d.menuCategory) ? d.menuCategory : MENU_CATEGORIES.includes(d.type) ? d.type : "Non classé");

// Un montant à saisir (volume, prix) : le texte est centré, le champ ne dépasse pas ce qu'il faut pour quelques chiffres.
const amountInputStyle = { height: "46px", boxSizing: "border-box", padding: "0 8px", textAlign: "center", borderRadius: "12px", border: `2px solid ${COLORS.paperAlt}`, background: COLORS.surface, color: COLORS.ink, fontSize: "14px", outline: "none" };
const fieldLabelStyle = { fontSize: "12px", fontWeight: 600, color: COLORS.inkSoft, display: "block", marginBottom: "6px" };
const stepButtonStyle = { width: "26px", height: "26px", borderRadius: "7px", border: "none", fontSize: "15px", fontWeight: 700, cursor: "pointer", flexShrink: 0 };
const textButtonStyle = { background: "none", border: "none", fontSize: "13px", fontWeight: 600, cursor: "pointer", padding: "8px 4px" };
const iconButtonStyle = { background: "none", border: "none", cursor: "pointer", padding: "8px 4px", display: "flex" };
const cardStyle = { background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "10px" };
const groupTitleStyle = { fontSize: "13px", fontWeight: 700, color: COLORS.inkSoft, margin: "16px 0 8px", display: "flex", alignItems: "center", gap: "8px" };

// Les lignes de la carte regroupées par produit : un même produit servi en plusieurs volumes n'occupe qu'un bloc, ses volumes en pastilles, du plus petit au plus
// grand (volume vide en dernier). Comme dans BibaSolo : par fiche du produit ET par catégorie de la carte (« Gin » en Spiritueux et « Gin » en Shots restent deux blocs).
function groupMenuItems(items) {
  const groups = [];
  const byKey = new Map();
  for (const item of items) {
    const key = `${categoryOf(item)}|${item.sourceDrinkId || item.name}`;
    const existing = byKey.get(key);
    if (existing) existing.variants.push(item);
    else {
      const group = { key, variants: [item] };
      byKey.set(key, group);
      groups.push(group);
    }
  }
  const volumeOf = (v) => (v.volumeCl > 0 ? v.volumeCl : null);
  for (const g of groups) {
    g.variants.sort((x, y) => {
      const a = volumeOf(x);
      const b = volumeOf(y);
      if (a === null || b === null) return a === b ? 0 : a === null ? 1 : -1;
      return a - b;
    });
  }
  return groups;
}

// Le bloc d'un produit de la carte, comme dans BibaRoom : le rond, le nom et le prix du volume choisi, puis les volumes en pastilles (une seule, pleine, quand il n'y a
// qu'un volume), avec « − », la quantité commandée et « + ». Les pastilles ne changent que le volume (et le prix) ; le « + » ajoute un verre de ce volume.
// Définie hors de l'écran : sinon React la remonte à chaque rendu et le volume choisi s'efface.
function MenuProductBlock({ variants, lines, currency, onAdd, onRemove, derivativesFor }) {
  const [selectedId, setSelectedId] = useState(() => (variants.find((v) => v.isDefault) || variants[0]).id);
  const [variantCode, setVariantCode] = useState(null);
  const selected = variants.find((v) => v.id === selectedId) || variants[0];
  // Les dérivés (Mazout, Tango… ; Coca, Orange…) que la fiche du produit propose, comme dans BibaRoom : une rangée de pastilles sous les volumes, grises, roses quand active, sans « Nature »
  // (aucune active = le produit tel quel, un second appui la désactive). « − », le compteur et « + » suivent la pastille active ; elle se désactive après chaque ajout. Jamais pour un shot.
  const derivatives = derivativesFor && selected.sourceDrinkId && !isShotEntry(selected) ? derivativesFor(selected.sourceDrinkId) : [];
  const activeVariant = derivatives.find((d) => d.code === variantCode) || null;
  const key = menuLineKey(selected, activeVariant?.code);
  const count = lines.find((l) => l.key === key)?.qty || 0;
  // Un bloc par dérivé commandé (Mehdi, 2026-12-29, 10:45 : « une Jupiler nature et 2 Jupiler Mazout : 2 blocs différents »), sous le bloc du produit, qui ne compte que les verres « nature ».
  const natureCount = lines.find((l) => l.key === menuLineKey(selected, null))?.qty || 0;
  const derivativeBlocks = derivatives
    .flatMap((d) => variants.map((v) => ({ item: v, derivative: d, n: lines.find((l) => l.key === menuLineKey(v, d.code))?.qty || 0 })))
    .filter((b) => b.n > 0);
  const price = priceOf(selected);
  // Une pastille ne dit que le volume : dans un lieu, un produit est en fût ou en bouteille, pas les deux (Mehdi, 2026-12-29, 10:45).
  const pillText = (v) => (v.volumeCl > 0 ? `${formatQuantity(v.volumeCl)} ${volumeUnit(v.type)}` : "–");
  const pillStyle = (on) => ({
    background: on ? COLORS.amber : "transparent",
    color: on ? COLORS.paper : COLORS.inkSoft,
    border: `1.5px solid ${on ? COLORS.amber : COLORS.inkSoft}`,
    borderRadius: "999px",
    padding: "2px 8px",
    fontSize: "11.5px",
    fontWeight: 700,
  });
  const productBlock = (
    <div
      data-menu-block
      style={{ background: natureCount > 0 ? COLORS.surfaceAlt : COLORS.paperAlt, border: `2px solid ${natureCount > 0 ? COLORS.amber : "transparent"}`, borderRadius: "12px", padding: "8px 10px", display: "flex", alignItems: "center", gap: "10px" }}
    >
      <EntityAvatar photoUrl={selected.photoUrl} photoEmoji={selected.avatarEmoji} size={44} fallbackIcon="bottle" />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
          <span data-block-name style={{ fontWeight: 600, fontSize: "14px", minWidth: 0, whiteSpace: "nowrap", overflowX: "auto", scrollbarWidth: "none", msOverflowStyle: "none" }}>{selected.name}</span>
          {price != null && (
            <span data-block-price style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "14px", color: COLORS.ink, flexShrink: 0 }}><MoneyAmount jetonIcon="pink" value={price} currency={currencyOf(currency)} jetonIconSize={13} /></span>
          )}
        </div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", marginTop: "6px" }}>
          <div role="group" aria-label="Volume" style={{ display: "flex", alignItems: "center", gap: "5px", flexWrap: "wrap", minWidth: 0 }}>
            {variants.length > 1 ? (
              variants.map((v) => (
                <button key={v.id} type="button" data-volume-pill aria-pressed={v.id === selected.id} onClick={() => setSelectedId(v.id)} style={{ ...pillStyle(v.id === selected.id), cursor: "pointer" }}>
                  {pillText(v)}
                </button>
              ))
            ) : selected.volumeCl > 0 && hasVolume(selected.type) ? (
              <span data-volume-pill style={pillStyle(true)}>{pillText(selected)}</span>
            ) : null}
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", flexShrink: 0 }}>
            <button
              onClick={() => onRemove(key)}
              disabled={count === 0}
              aria-label={`Retirer un verre : ${selected.name}`}
              style={{ width: "28px", height: "28px", borderRadius: "8px", border: "none", background: count === 0 ? "transparent" : COLORS.paperAlt, color: COLORS.inkSoft, fontSize: "16px", cursor: count === 0 ? "default" : "pointer", display: "flex", alignItems: "center", justifyContent: "center", padding: 0 }}
            >
              −
            </button>
            <span data-menu-count style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "15px", minWidth: "14px", textAlign: "center" }}>{count}</span>
            <button
              onClick={() => {
                onAdd(selected, activeVariant);
                setVariantCode(null);
              }}
              aria-label={`Ajouter un verre : ${selected.name}`}
              style={{ width: "28px", height: "28px", borderRadius: "8px", border: "none", background: COLORS.amber, color: COLORS.paper, fontSize: "16px", fontWeight: 700, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", padding: 0 }}
            >
              +
            </button>
          </div>
        </div>
        {derivatives.length > 0 && (
          <BeerDerivativePills derivatives={derivatives} activeCode={activeVariant?.code || null} onChange={setVariantCode} style={{ marginTop: "8px" }} />
        )}
      </div>
    </div>
  );
  if (derivativeBlocks.length === 0) return productBlock;
  return (
    <>
      {productBlock}
      {derivativeBlocks.map((b) => (
        <MenuDerivativeBlock key={`${b.item.id}-${b.derivative.code}`} item={b.item} derivative={b.derivative} count={b.n} currency={currency} showVolume={variants.length > 1} onAdd={() => onAdd(b.item, b.derivative)} onRemove={() => onRemove(menuLineKey(b.item, b.derivative.code))} />
      ))}
    </>
  );
}

// Le bloc d'un dérivé commandé (Jupiler · Mazout) : le même bloc que le produit, sans pastilles, avec « − », le nombre de verres et « + ».
function MenuDerivativeBlock({ item, derivative, count, currency, showVolume, onAdd, onRemove }) {
  const price = priceOf(item);
  const label = drinkLabel({ name: item.name, variantName: derivative.name });
  const volumeText = showVolume && item.volumeCl > 0 && hasVolume(item.type) ? `${formatQuantity(item.volumeCl)} ${volumeUnit(item.type)}` : null;
  return (
    <div data-menu-derivative style={{ background: COLORS.surfaceAlt, border: `2px solid ${COLORS.amber}`, borderRadius: "12px", padding: "8px 10px", display: "flex", alignItems: "center", gap: "10px" }}>
      <EntityAvatar photoUrl={item.photoUrl} photoEmoji={item.avatarEmoji} size={44} fallbackIcon="bottle" />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
          <span data-block-name style={{ fontWeight: 600, fontSize: "14px", minWidth: 0, whiteSpace: "nowrap", overflowX: "auto", scrollbarWidth: "none", msOverflowStyle: "none" }}><DrinkName entry={{ name: item.name, variantName: derivative.name }} /></span>
          {price != null && (
            <span data-block-price style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "14px", color: COLORS.ink, flexShrink: 0 }}><MoneyAmount jetonIcon="pink" value={price} currency={currencyOf(currency)} jetonIconSize={13} /></span>
          )}
        </div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", marginTop: "6px" }}>
          <div style={{ display: "flex", alignItems: "center", minWidth: 0 }}>
            {volumeText && (
              <span data-volume-pill style={{ background: COLORS.amber, color: COLORS.paper, border: `1.5px solid ${COLORS.amber}`, borderRadius: "999px", padding: "2px 8px", fontSize: "11.5px", fontWeight: 700 }}>{volumeText}</span>
            )}
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", flexShrink: 0 }}>
            <button onClick={onRemove} aria-label={`Retirer un verre : ${label}`} style={{ width: "28px", height: "28px", borderRadius: "8px", border: "none", background: COLORS.paperAlt, color: COLORS.inkSoft, fontSize: "16px", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", padding: 0 }}>
              −
            </button>
            <span data-menu-count style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "15px", minWidth: "14px", textAlign: "center" }}>{count}</span>
            <button onClick={onAdd} aria-label={`Ajouter un verre : ${label}`} style={{ width: "28px", height: "28px", borderRadius: "8px", border: "none", background: COLORS.amber, color: COLORS.paper, fontSize: "16px", fontWeight: 700, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", padding: 0 }}>
              +
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// Le - et le + d'une ligne de la commande.
function Stepper({ name, onMinus, onPlus }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: "6px", flexShrink: 0 }}>
      <button onClick={onMinus} aria-label={`Retirer un verre : ${name}`} style={{ ...stepButtonStyle, background: COLORS.paperAlt, color: COLORS.ink }}>
        −
      </button>
      <button onClick={onPlus} aria-label={`Ajouter un verre : ${name}`} style={{ ...stepButtonStyle, background: COLORS.amber, color: COLORS.paper }}>
        +
      </button>
    </div>
  );
}

export function BibaRoundScreen({ onBack, bibros = [], onTicketOpenChange = null }) {
  const [lines, setLines] = useState(loadLines);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [searchedFor, setSearchedFor] = useState("");
  // Mode « produits génériques seulement » : la même barre de recherche ne cherche plus que parmi eux (il n'y en a qu'une poignée, lus une fois).
  const [genericOnly, setGenericOnly] = useState(false);
  const [genericPill, setGenericPill] = useState("all");
  const [genericDrinks, setGenericDrinks] = useState(null);
  const [picked, setPicked] = useState(null);
  // Le dérivé choisi pour le produit en cours d'ajout (Mazout, Tango…), ou null : le produit tel quel.
  const [pickedVariant, setPickedVariant] = useState(null);
  const [volume, setVolume] = useState("");
  // Le prix de l'ajout depuis BibAtlas, facultatif : un montant, en euros ou en jetons.
  const [priceText, setPriceText] = useState("");
  const [priceUnit, setPriceUnit] = useState("euro");
  // Le lieu choisi (facultatif) : `venue` = ce qui est gardé et affiché, `venueFull` = le lieu complet, avec sa carte.
  const [venue, setVenue] = useState(loadVenue);
  const [venueFull, setVenueFull] = useState(null);
  const [venueSearchOpen, setVenueSearchOpen] = useState(false);
  const [venueQuery, setVenueQuery] = useState("");
  const [venueResults, setVenueResults] = useState([]);
  const [venueSearchedFor, setVenueSearchedFor] = useState("");
  const [activePill, setActivePill] = useState("all");
  // La page affichée : la commande, la carte du lieu, les favoris ou le ticket (chacune sur sa page, pour ne pas prendre la place de la commande).
  const [view, setView] = useState("order");
  // Sur la page « Ticket », la barre d'accès rapide du bas disparaît (demande de Mehdi, 2026-12-29, 14:46), et aussi sur le choix « Envoyer à » ouvert depuis le ticket (« 1 - Oui », 14:56) :
  // on le signale à l'application, et on remet « faux » en quittant la page ou l'écran.
  useEffect(() => {
    if (!onTicketOpenChange) return undefined;
    onTicketOpenChange(view === "ticket" || view === "send");
    return () => onTicketOpenChange(false);
  }, [view, onTicketOpenChange]);
  // Les favoris, et ceux qu'affiche la page « Favoris » : ceux d'à l'ouverture de la page, pour qu'une étoile retirée par erreur se remette sans que la ligne disparaisse.
  const [favorites, setFavorites] = useState(loadFavorites);
  const [favoritesShown, setFavoritesShown] = useState([]);
  // La dernière commande : celle du dernier ticket validé, gardée jusqu'à la validation suivante, sans limite de temps (Mehdi, 2026-12-29, 12:13 : « Sans limite »).
  const [lastOrder, setLastOrder] = useState(() => loadLines(LAST_ORDER_STORAGE_KEY));
  const rootRef = useRef(null);
  const firstRender = useRef(true);
  const searchRef = useRef(null);
  const venueSearchRef = useRef(null);

  // Changer de page : on repart du haut.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    rootRef.current?.scrollIntoView({ block: "start" });
  }, [view]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
    } catch {
      // Stockage indisponible : la commande vaut pour cette ouverture seulement.
    }
  }, [lines]);

  useEffect(() => {
    try {
      localStorage.setItem(LAST_ORDER_STORAGE_KEY, JSON.stringify(lastOrder));
    } catch {
      // Idem : la dernière commande vaut pour cette ouverture seulement.
    }
  }, [lastOrder]);

  useEffect(() => {
    try {
      localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(favorites));
    } catch {
      // Idem : les favoris valent pour cette ouverture seulement.
    }
  }, [favorites]);

  useEffect(() => {
    try {
      if (venue) localStorage.setItem(VENUE_STORAGE_KEY, JSON.stringify(venue));
      else localStorage.removeItem(VENUE_STORAGE_KEY);
    } catch {
      // Idem : le lieu vaut pour cette ouverture seulement.
    }
  }, [venue]);

  // À l'ouverture, le lieu gardé se relit pour retrouver sa carte à jour (la carte n'est pas gardée sur le téléphone).
  const savedVenueId = useRef(venue?.id || null);
  useEffect(() => {
    const id = savedVenueId.current;
    if (!id) return undefined;
    let cancelled = false;
    loadVenuesByIds([id]).then((found) => {
      if (!cancelled && found[0]) setVenueFull((current) => current || found[0]);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Même recherche que BibAtlas partout dans l'app : 350 ms après la dernière touche, deux lettres au moins.
  useEffect(() => {
    const q = query.trim();
    if (q.length < 2 || genericOnly) {
      setResults([]);
      setSearchedFor("");
      return undefined;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      searchDrinks(q).then((found) => {
        if (cancelled) return;
        setResults(found);
        setSearchedFor(q);
      });
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, genericOnly]);

  // La recherche d'un lieu : même rythme, mêmes deux lettres.
  useEffect(() => {
    const q = venueQuery.trim();
    if (!venueSearchOpen || q.length < 2) {
      setVenueResults([]);
      setVenueSearchedFor("");
      return undefined;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      searchVenues(q, 8).then((found) => {
        if (cancelled) return;
        setVenueResults(found);
        setVenueSearchedFor(q);
      });
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [venueQuery, venueSearchOpen]);

  // La carte du lieu : une ligne par volume, avec la fiche du produit (nom, type), sans les produits dont la fiche n'existe plus.
  const drinksDirectory = useTargetedDrinks(venueFull?.menu);
  const menuItems = useMemo(() => {
    if (!venueFull) return [];
    const seen = new Set();
    return flattenMenu(venueMenuWithFiches(venueFull.menu, drinksDirectory))
      .map((d) => resolveMenuItem(d, drinksDirectory))
      .filter((d) => d.name && !seen.has(d.id) && seen.add(d.id));
  }, [venueFull, drinksDirectory]);
  const categoryPills = [...MENU_CATEGORIES, "Non classé"].filter((c) => menuItems.some((d) => categoryOf(d) === c));
  const shownPill = categoryPills.includes(activePill) ? activePill : "all";
  const searching = query.trim().length >= 2;
  const menuMatches = useMemo(() => {
    if (!searching) return [];
    const matches = makeSearchMatcher(query);
    return menuItems.filter((d) => matches(entityNames(d)));
  }, [menuItems, query, searching]);

  const currency = venue?.defaultCurrency;

  useEffect(() => {
    if (genericOnly && genericDrinks === null) loadGenericDrinks().then(setGenericDrinks);
  }, [genericOnly, genericDrinks]);
  // En mode génériques : la liste complète sans rien taper, puis filtrée au fil de la saisie (même règle de recherche que partout). La carte du lieu est mise de côté.
  const genericList = useMemo(() => {
    if (!genericOnly) return [];
    const matches = makeSearchMatcher(query);
    return (genericDrinks || []).filter((d) => matches(entityNames(d))).sort((a, b) => a.name.localeCompare(b.name, "fr", { sensitivity: "base" }));
  }, [genericOnly, genericDrinks, query]);
  // Par catégorie plutôt que par ordre alphabétique, avec des pastilles de catégories (Mehdi, 2026-12-29) : les catégories qui ont au moins un générique (parmi ceux qui
  // correspondent à la saisie), dans l'ordre des catégories de la carte ; dans chacune, par nom. Si la pastille choisie disparaît (saisie), on revient sur « Tous ».
  const genericCategories = [...MENU_CATEGORIES, "Non classé"].filter((c) => genericList.some((d) => genericCategoryOf(d) === c));
  const shownGenericPill = genericCategories.includes(genericPill) ? genericPill : "all";
  const genericGroups = (shownGenericPill === "all" ? genericCategories : [shownGenericPill]).map((cat) => ({ cat, items: genericList.filter((d) => genericCategoryOf(d) === cat) }));
  const genericHeaders = shownGenericPill === "all" && genericCategories.length > 1;

  // Les dérivés (Mazout, Tango… ; Coca, Orange…) : la liste commune est lue une fois par session, puis ceux des produits qu'on voit (produit choisi, carte du lieu, résultats), pour que la
  // rangée de pastilles soit là dès l'appui. C'est la fiche du produit, côté Gestion, qui décide qui en a ; un produit sans dérivé ne montre aucune pastille.
  const derivativeIds = useMemo(
    () => [picked?.id, ...menuItems.map((d) => d.sourceDrinkId), ...results.map((d) => d.id), ...(genericOnly ? genericList.map((d) => d.id) : [])].filter(Boolean),
    [picked, menuItems, results, genericOnly, genericList]
  );
  const { forProduct: derivativesFor } = useBeerDerivatives(derivativeIds);
  const pickedDerivatives = picked && !isShotEntry(picked) ? derivativesFor(picked.id) : [];
  // Une pastille de dérivé : un dérivé qui a un volume de verre sur la fiche remplace le volume du champ (d'une bière), et on le retrouve en le quittant (comme dans BibaSolo).
  const changePickedVariant = (code) => {
    const previous = pickedDerivatives.find((d) => d.code === pickedVariant) || null;
    const next = pickedDerivatives.find((d) => d.code === code) || null;
    setPickedVariant(code);
    if (hasVolume(picked.type)) setVolume((text) => volumeAfterVariantChange({ currentText: text, previous, next, volumeAvant: defaultVolumeText(picked) }));
  };
  const shownResults = genericOnly ? genericList : results;
  const shownMenuMatches = genericOnly ? [] : menuMatches;

  const chooseVenue = (v) => {
    setVenue(lightVenue(v));
    setVenueFull(v);
    setLines(withoutPrices);
    setVenueSearchOpen(false);
    setVenueQuery("");
    setActivePill("all");
  };

  const removeVenue = () => {
    setVenue(null);
    setVenueFull(null);
    setLines(withoutPrices);
    setActivePill("all");
    setView("order");
  };

  const openVenueSearch = () => {
    setVenueSearchOpen(true);
    setTimeout(() => venueSearchRef.current?.focus(), 0);
  };

  const closeVenueSearch = () => {
    setVenueSearchOpen(false);
    setVenueQuery("");
  };

  const pick = (drink) => {
    setPicked(drink);
    setPickedVariant(null);
    setVolume(defaultVolumeText(drink));
    setPriceText("");
    setPriceUnit(currencyOf(venue?.defaultCurrency));
  };

  const resetSearch = () => {
    setPicked(null);
    setPickedVariant(null);
    setQuery("");
    setResults([]);
    setSearchedFor("");
    // Après l'ajout d'un produit, on revient à la commande : le mode « génériques seulement » se désactive (Mehdi, 2026-12-29).
    setGenericOnly(false);
  };

  const addPicked = () => {
    if (!picked) return;
    const cl = hasVolume(picked.type) ? parseVolume(volume) : null;
    // Prix facultatif : saisi, il se tape à la main et reste sur sa ligne (même si le lieu change). La clé le contient (et la monnaie, pour les jetons).
    const price = parsePrice(priceText, priceUnit);
    const variant = pickedDerivatives.find((d) => d.code === pickedVariant) || null;
    const productKey = variantKeyPart(picked.id, variant?.code);
    const key = price != null ? `${productKey}|${cl ?? ""}|${price}${priceUnit === "jeton" ? "|jeton" : ""}` : `${productKey}|${cl ?? ""}`;
    setLines((prev) => {
      const existing = prev.find((l) => l.key === key);
      if (existing) return prev.map((l) => (l.key === key ? { ...l, qty: l.qty + 1 } : l));
      return [...prev, { key, drinkId: picked.id, name: picked.name, type: picked.type, volumeCl: cl, price, ...(price != null ? { currency: priceUnit, manualPrice: true } : {}), qty: 1, photoUrl: picked.photoUrl || null, avatarEmoji: picked.avatarEmoji || null, generic: !!picked.isGeneric, ...(variant ? { variantCode: variant.code, variantName: variant.name } : {}) }];
    });
    resetSearch();
    // Prêt pour la boisson suivante.
    setTimeout(() => searchRef.current?.focus(), 0);
  };

  // Un verre de la carte du lieu : volume et prix sont ceux de la carte, rien à régler ; la recherche reste en place pour le verre suivant.
  const addMenuItem = (d, variant = null) => {
    const key = menuLineKey(d, variant?.code);
    setLines((prev) => {
      const existing = prev.find((l) => l.key === key);
      if (existing) return prev.map((l) => (l.key === key ? { ...l, qty: l.qty + 1 } : l));
      return [...prev, { key, drinkId: d.sourceDrinkId || null, name: d.name, type: d.type, volumeCl: d.volumeCl ?? null, price: priceOf(d), qty: 1, photoUrl: d.photoUrl || null, avatarEmoji: d.avatarEmoji || null, generic: !!d.isGeneric, ...(variant ? { variantCode: variant.code, variantName: variant.name } : {}) }];
    });
  };

  // L'étoile d'une ligne de la commande : met ce produit, à ce volume, en favori, ou l'en retire.
  const toggleFavoriteLine = (l) => {
    const key = favoriteKeyOfLine(l);
    setFavorites((prev) =>
      prev.some((f) => f.key === key)
        ? prev.filter((f) => f.key !== key)
        : [{ key, drinkId: l.drinkId, name: l.name, type: l.type, volumeCl: hasVolume(l.type) ? l.volumeCl ?? null : null, photoUrl: l.photoUrl || null, avatarEmoji: l.avatarEmoji || null, generic: !!l.generic, ...(l.variantCode ? { variantCode: l.variantCode, variantName: l.variantName || null } : {}), evening: eveningKey() }, ...prev]
    );
  };
  // L'étoile d'une ligne de la page « Favoris » : même bascule.
  const toggleFavorite = (f) => setFavorites((prev) => (prev.some((x) => x.key === f.key) ? prev.filter((x) => x.key !== f.key) : [f, ...prev]));

  // Le verre de la carte du lieu qui correspond à un favori, s'il y en a un : l'ajouter reprend alors son prix. Une bière : même produit, même volume. Le reste : le produit
  // seul, sans regarder le volume (la variante par défaut de la carte, ou la première), puisque le volume n'y compte pas.
  const menuItemOfFavorite = (f) => {
    const same = menuItems.filter((d) => d.sourceDrinkId === f.drinkId);
    if (hasVolume(f.type)) return same.find((d) => (d.volumeCl ?? null) === (f.volumeCl ?? null)) || null;
    return same.find((d) => d.isDefault) || same[0] || null;
  };
  const addFavorite = (f) => {
    const item = menuItemOfFavorite(f);
    if (item) {
      addMenuItem(item, f.variantCode ? { code: f.variantCode, name: f.variantName } : null);
      return;
    }
    setLines((prev) => {
      const existing = prev.find((l) => l.key === f.key);
      if (existing) return prev.map((l) => (l.key === f.key ? { ...l, qty: l.qty + 1 } : l));
      return [...prev, { key: f.key, drinkId: f.drinkId, name: f.name, type: f.type, volumeCl: f.volumeCl ?? null, price: null, qty: 1, photoUrl: f.photoUrl || null, avatarEmoji: f.avatarEmoji || null, generic: !!f.generic, ...(f.variantCode ? { variantCode: f.variantCode, variantName: f.variantName } : {}) }];
    });
  };
  // Le verre que « + » ajoute pour un favori est celui que « − » retire : la ligne de la carte (avec prix) si le lieu a ce verre, sinon la ligne sans prix.
  const favoriteLineKey = (f) => {
    const item = menuItemOfFavorite(f);
    return item ? menuLineKey(item, f.variantCode) : f.key;
  };
  const favoriteCount = (f) => lines.filter((l) => favoriteKeyOfLine(l) === f.key).reduce((sum, l) => sum + l.qty, 0);
  const openFavorites = () => {
    setFavoritesShown(favorites);
    setView("favorites");
  };

  const changeQty = (key, delta) => {
    setLines((prev) => prev.flatMap((l) => (l.key !== key ? [l] : l.qty + delta > 0 ? [{ ...l, qty: l.qty + delta }] : [])));
  };

  // Trier la commande à la main (Mehdi, 2026-12-29, 15:18 : « on doit pouvoir trier manuellement les produits de la liste (sur la liste, pas le ticket) ») :
  // appui long sur une ligne puis glissement. Le ticket, l'image partagée et le message suivent l'ordre de la liste.
  const orderListRef = useRef(null);
  const { draggingKey, onRowPointerDown } = useLongPressReorder({ listRef: orderListRef, rowAttr: "data-line", onMove: (fromKey, toKey) => setLines((prev) => moveLineTo(prev, fromKey, toKey)) });

  const total = lines.reduce((sum, l) => sum + l.qty, 0);
  // Le total n'est donné que si chaque verre a un prix : un total partiel serait trompeur.
  const everyLinePriced = lines.length > 0 && lines.every((l) => l.price != null);
  // La monnaie d'une ligne : celle de son prix tapé à la main, sinon celle du lieu. Pas de total si les monnaies se mélangent (euros et jetons).
  const lineCurrency = (l) => currencyOf(l.currency || currency);
  const totalCurrency = everyLinePriced && new Set(lines.map(lineCurrency)).size === 1 ? lineCurrency(lines[0]) : null;
  const anyPrice = lines.some((l) => l.price != null);
  const totalPrice = totalCurrency ? Math.round(lines.reduce((sum, l) => sum + l.qty * l.price, 0) * 100) / 100 : null;

  // Le ticket en image, prête dès que la page du ticket s'ouvre : le partage doit partir tout de suite à l'appui (Safari refuse si on attend). Seulement sur un appareil qui sait partager un fichier.
  const [ticketFile, setTicketFile] = useState(null);
  useEffect(() => {
    if (view !== "ticket" || !canShareImageFile()) {
      setTicketFile(null);
      return undefined;
    }
    let cancelled = false;
    renderTicketImage({
      title: venue ? venue.name : null,
      lines: lines.map((l) => ({
        name: l.name,
        variantName: l.variantName || null,
        volumeText: volumeLabel(l.volumeCl, l.type).trim() || null,
        qty: l.qty,
        price: l.price != null ? l.qty * l.price : null,
        currency: lineCurrency(l),
      })),
      total: totalPrice != null ? { price: totalPrice, currency: totalCurrency } : null,
      avatar: venue ? { photoUrl: venue.profilePhotoUrl || null, emoji: venue.avatarEmoji || null } : null,
    })
      .then((blob) => {
        if (!cancelled && blob) setTicketFile(new File([blob], "ticket-biba-round.png", { type: "image/png" }));
      })
      .catch(() => {
        if (!cancelled) setTicketFile(null);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, lines, venue]);
  // L'icône d'envoi n'apparaît que si on a au moins un Bibax à qui écrire (un Bibax dont on connaît le compte).
  const canSendToBibax = lines.length > 0 && bibros.some((b) => b.code && b.userId);
  const shareTicket = async () => {
    if (!ticketFile) return;
    const result = await shareImageFile({ file: ticketFile, title: venue ? venue.name : "BibaRound" });
    if (result.error) notify(result.error);
  };

  // Envoyer la commande à un Bibax (Mehdi, 2026-12-29 : « sur Bibamus (si le tiers a l'app Bibamus) pour qu'il puisse lui aussi avoir la commande […] en mode édition ») : un message dans
  // votre conversation BibaPing, que le Bibax ouvre dans son BibaRound. Renvoie null quand c'est parti, le texte de l'erreur si ça a échoué, « faux » si on a renoncé (le choix reste ouvert).
  const sendOrderTo = async (bibax) => {
    const name = [bibax.firstName || bibax.name, bibax.lastName].filter(Boolean).join(" ") || "ce Bibax";
    const built = buildOrderPayload(lines, venue);
    if (built.error) return built.error;
    const ok = await askConfirm({ title: `Envoyer la commande à ${name}\u00A0?`, confirmLabel: "Envoyer" });
    if (!ok) return false;
    const conversation = await openDirectConversation(bibax.userId);
    if (!conversation || conversation.error) return "Impossible d'ouvrir la conversation pour l'instant.\nRéessaie plus tard.";
    const sent = await sendMessage(conversation.id, orderMessageBody(lines), null, built.payload);
    if (sent?.error) return sent.error;
    notify(`Commande envoyée à ${name}`, "info");
    setView("ticket");
    return null;
  };

  const clearOrder = async () => {
    const ok = await askConfirm({ title: "Effacer la commande ?", message: "Toute la liste sera vidée.", confirmLabel: "Effacer", danger: true });
    if (ok) setLines([]);
  };

  // La dernière commande revient telle qu'elle était (produits, volumes, dérivés, prix), modifiable. Elle reste gardée : effacer la liste la laisse disponible.
  const restoreLastOrder = () => setLines(lastOrder.map((l) => ({ ...l })));

  // La commande est reçue : le ticket est validé, la commande se garde comme « dernière commande » et la liste repart à zéro. Le lieu et les favoris restent (la tournée suivante est souvent au même endroit).
  const validateTicket = () => {
    if (lines.length > 0) setLastOrder(lines);
    setLines([]);
    setView("order");
    notify("Liste remise à zéro", "info");
  };

  // Les blocs produit de la carte : un par produit, ses volumes en pastilles.
  const renderMenuBlocks = (items) =>
    groupMenuItems(items).map((g) => <MenuProductBlock key={g.key} variants={g.variants} lines={lines} currency={currency} onAdd={addMenuItem} onRemove={(key) => changeQty(key, -1)} derivativesFor={derivativesFor} />);

  const groupHeader = (label) => (
    <div style={groupTitleStyle}>
      <span style={{ width: "4px", height: "14px", background: COLORS.amber, borderRadius: "2px", flexShrink: 0 }} />
      {label}
    </div>
  );

  // Une ligne de résultat de BibAtlas (ou un produit générique) : un appui ouvre le choix du volume.
  const renderResultRow = (d) => (
    <button
      key={d.id}
      onClick={() => pick(d)}
      data-result={d.id}
      style={{ ...cardStyle, textAlign: "left", color: COLORS.ink, padding: "10px 12px", cursor: "pointer", display: "flex", alignItems: "center", gap: "10px" }}
    >
      <EntityAvatar photoUrl={d.photoUrl} photoEmoji={d.avatarEmoji} size={36} fallbackIcon="bottle" />
      <span data-result-name style={{ fontWeight: 600, fontSize: "14px", minWidth: 0, flex: 1, whiteSpace: "nowrap", overflowX: "auto", scrollbarWidth: "none", msOverflowStyle: "none" }}>{d.name}</span>
    </button>
  );

  const menuGroups = shownPill === "all" ? categoryPills : [shownPill];
  const hasMenu = menuItems.length > 0;

  // La carte du lieu, sur sa page : pastilles de catégories, puis un bloc par produit. Le bouton du bas ramène à la commande et en rappelle le total.
  if (view === "menu" && venue && hasMenu) {
    return (
      <div ref={rootRef} data-testid="biba-round-menu-page" style={{ padding: "8px 20px 28px", display: "flex", flexDirection: "column", flex: 1 }}>
        <PageHeader onBack={() => setView("order")} />
        <h1 style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "22px", margin: "4px 0 2px 0", display: "flex", alignItems: "center", gap: "10px" }}>
          <span style={{ width: "4px", height: "20px", background: COLORS.amber, borderRadius: "2px", display: "inline-block" }} />
          Carte
        </h1>
        <p style={{ fontSize: "13px", color: COLORS.inkSoft, margin: "0 0 16px 0" }}>{venue.name}</p>
        {categoryPills.length > 1 && (
          <div style={{ display: "flex", flexWrap: "nowrap", gap: "8px", overflowX: "auto", padding: "2px 0 6px", scrollbarWidth: "none", msOverflowStyle: "none" }}>
            {["all", ...categoryPills].map((key) => (
              <CategoryPill key={key} label={key === "all" ? "Tous" : drinkTypeLabel(key)} active={key === shownPill} onClick={() => setActivePill(key)} />
            ))}
          </div>
        )}
        <div data-testid="biba-round-menu">
          {menuGroups.map((cat) => (
            <div key={cat}>
              {shownPill === "all" && categoryPills.length > 1 && groupHeader(drinkTypeLabel(cat).toUpperCase())}
              <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginTop: shownPill === "all" && categoryPills.length > 1 ? 0 : "8px" }}>
                {renderMenuBlocks(menuItems.filter((d) => categoryOf(d) === cat))}
              </div>
            </div>
          ))}
        </div>
        {lines.length > 0 && (
          <button
            data-testid="biba-round-to-order"
            onClick={() => setView("order")}
            style={{ position: "sticky", bottom: "14px", display: "block", margin: "18px auto 0", background: COLORS.amber, color: COLORS.paper, border: "none", borderRadius: "999px", padding: "10px 18px", fontWeight: 700, fontSize: "13.5px", cursor: "pointer", boxShadow: "0 4px 14px rgba(0,0,0,0.35)" }}
          >
            Commande ({total}){totalPrice != null && (<> · <MoneyAmount jetonIcon="pink" value={totalPrice} currency={totalCurrency} jetonIconSize={13} /></>)}
          </button>
        )}
      </div>
    );
  }

  // Les favoris, sur leur page : un bloc par produit et volume, avec son étoile (retirée par erreur, elle se remet), « − », la quantité commandée et « + ».
  // Le ticket : le récapitulatif de la commande, à lire au comptoir. « Modifier » ramène à la commande, intacte, pour y rajouter quelqu'un à la dernière minute.
  if (view === "send") {
    return (
      <div ref={rootRef} style={{ flex: 1, display: "flex", flexDirection: "column" }}>
        <NewConversationScreen title="Envoyer à" bibros={bibros} onPick={sendOrderTo} onBack={() => setView("ticket")} />
      </div>
    );
  }

  if (view === "ticket") {
    return (
      <div ref={rootRef} data-testid="biba-round-ticket-page" style={{ flex: 1, display: "flex", flexDirection: "column", background: COLORS.chalkBg, color: COLORS.chalkWhite, padding: "24px 12px 20px 12px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px" }}>
          <button onClick={() => setView("order")} data-testid="biba-round-ticket-edit" style={{ display: "flex", alignItems: "center", gap: "6px", background: "none", border: "none", cursor: "pointer", padding: 0 }}>
            <NavIcon name="back-triangle" size={16} color={COLORS.amber} />
            <span style={{ color: COLORS.chalkWhite, fontSize: "14px", fontWeight: 700 }}>Modifier</span>
          </button>
          <span style={{ fontFamily: "'Urbanist', sans-serif", fontSize: "20px", fontWeight: 800, color: COLORS.chalkWhite }}>TICKET</span>
        </div>

        {/* Plus de grand cadre autour du ticket (Mehdi, 2026-12-29, 13:27 : « Enlever le cadre principal pour gagner de la place. Augmenter la taille du cadre des produits pour gagner de la place ») :
            le cadre vert des produits prend toute la largeur. Le lieu : son rond-profil, son nom en blanc et plus petit. */}
        <div data-testid="biba-round-ticket" style={{ marginTop: "14px", display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "14px" }}>
            {venue && <EntityAvatar photoUrl={venue.profilePhotoUrl} photoEmoji={venue.avatarEmoji} size={32} />}
            <div style={{ minWidth: 0 }}>
              <h1 data-testid="biba-round-ticket-title" style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "19px", lineHeight: 1.15, margin: "0 0 2px 0", color: COLORS.chalkWhite }}>
                {venue ? venue.name : (<><span style={{ color: COLORS.chalkWhite }}>Biba</span><span style={{ color: COLORS.amber }}>Round</span></>)}
              </h1>
              <p style={{ fontFamily: "'Urbanist', sans-serif", fontSize: "12px", opacity: 0.55, margin: 0 }}>
                {total} conso{total > 1 ? "s" : ""}
              </p>
            </div>
          </div>

          {/* Le fond du « Total comptoir » (Mehdi, 2026-12-29, 15:36 : « mettre le fond dans une autre couleur pour bien différencier avec les produits » ; 15:41 : « 1 - B ») :
                les deux bandes « TOTAL COMPTOIR × n » (haut) et « Total » (bas) ont un fond bleu plus clair ; les produits restent sur le fond normal, entre les deux. */}
          <div data-ticket-frame style={{ border: `2px solid ${COLORS.amber}`, borderRadius: "12px", overflow: "hidden" }}>
            <div data-ticket-head style={{ display: "flex", alignItems: "baseline", gap: "8px", padding: "12px 16px", background: COLORS.surfaceAlt }}>
              <div style={{ flex: 1, fontSize: "13px", fontWeight: 700, opacity: 0.8 }}>TOTAL COMPTOIR</div>
              <div data-ticket-total-qty style={{ minWidth: "40px", textAlign: "center", whiteSpace: "nowrap", fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "15px", color: COLORS.amber, flexShrink: 0 }}>× {total}</div>
              {anyPrice && <div style={{ minWidth: "58px", flexShrink: 0 }} />}
            </div>
            {/* Plus d'espace entre les produits (Mehdi, 2026-12-29, 15:06 : « + d'espace entre les produits. On a de la place » ; 15:36 : « encore ajouter de l'espace » ; 15:41 : « encore + ») : 24 px (18 px de 15:36 à 15:41, 12 px de 15:06 à 15:36, 5 px avant). */}
            <div data-ticket-lines style={{ display: "flex", flexDirection: "column", gap: "24px", padding: "20px 16px" }}>
              {lines.map((l) => (
                <div key={l.key} data-ticket-line={l.key} style={{ display: "flex", alignItems: "baseline", gap: "8px", fontSize: "15px", fontWeight: 700 }}>
                  {/* Un petit point vert fluo devant chaque produit (Mehdi, 2026-12-29, 14:14 : « pour bien voir la ligne. Car en cas de produit sur 2 lignes, on peut croire que c'est un autre produit sur la 2e ligne » ;
                      14:23 : « Essaye avec des petits points vert fluo ») ; la 2e ligne d'un produit reste alignée sous son nom, pas sous le point. */}
                  <span style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "baseline", gap: "6px" }}>
                    <span aria-hidden="true" data-ticket-dot style={{ width: "5px", height: "5px", borderRadius: "50%", background: COLORS.amber, flexShrink: 0, transform: "translateY(-2px)" }} />
                    <span style={{ minWidth: 0 }}>
                      <DrinkName entry={l} />
                      {volumeLabel(l.volumeCl, l.type) && <span style={{ fontWeight: 800, color: COLORS.amber, fontSize: "13px", whiteSpace: "nowrap" }}>{volumeLabel(l.volumeCl, l.type)}</span>}
                    </span>
                  </span>
                  <span data-ticket-qty style={{ minWidth: "40px", textAlign: "center", whiteSpace: "nowrap", fontFamily: "'Urbanist', sans-serif", fontWeight: 800, color: COLORS.chalkWhite, fontSize: "13px", flexShrink: 0 }}>× {l.qty}</span>
                  {anyPrice && (
                    <span style={{ minWidth: "58px", textAlign: "right", fontFamily: "'Urbanist', sans-serif", fontWeight: 800, color: COLORS.amber, flexShrink: 0, whiteSpace: "nowrap" }}>
                      {l.price != null && <MoneyAmount jetonIcon="pink" value={l.qty * l.price} currency={lineCurrency(l)} jetonIconSize={13} />}
                    </span>
                  )}
                </div>
              ))}
            </div>
            {totalPrice != null && (
              <div data-testid="biba-round-ticket-total" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 16px", background: COLORS.surfaceAlt }}>
                <span style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "26px", color: COLORS.amber }}>Total</span>
                <span style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "26px", color: COLORS.amber }}>
                  <MoneyAmount jetonIcon="pink" value={totalPrice} currency={totalCurrency} jetonIconSize={22} />
                </span>
              </div>
            )}
          </div>
        </div>

        {(ticketFile || canSendToBibax) && (
          <div style={{ display: "flex", justifyContent: "flex-end", alignItems: "center", gap: "14px", marginTop: "6px" }}>
            {canSendToBibax && (
              <button onClick={() => setView("send")} aria-label="Envoyer à un Bibax" data-testid="biba-round-ticket-send" style={iconButtonStyle}>
                <img src={bibaPingIconUrl} alt="" style={{ height: "20px" }} />
              </button>
            )}
            {ticketFile && (
              <button onClick={shareTicket} aria-label="Partager le ticket" data-testid="biba-round-ticket-share" style={iconButtonStyle}>
                <NavIcon name="share" size={20} color={COLORS.amber} />
              </button>
            )}
          </div>
        )}

        <PrimaryButton onClick={validateTicket} style={{ marginTop: ticketFile || canSendToBibax ? "24px" : "16px", width: "100%" }} withCheck>
          Valider le ticket
        </PrimaryButton>
      </div>
    );
  }

  if (view === "favorites") {
    return (
      <div ref={rootRef} data-testid="biba-round-favorites-page" style={{ padding: "8px 20px 28px", display: "flex", flexDirection: "column", flex: 1 }}>
        <PageHeader onBack={() => setView("order")} />
        <h1 style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "22px", margin: "4px 0 16px 0", display: "flex", alignItems: "center", gap: "10px" }}>
          <span style={{ width: "4px", height: "20px", background: COLORS.amber, borderRadius: "2px", display: "inline-block" }} />
          Favoris
        </h1>
        <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
          {favoritesShown.map((f) => {
            const isFavorite = favorites.some((x) => x.key === f.key);
            const count = favoriteCount(f);
            const price = priceOf(menuItemOfFavorite(f));
            return (
              <div
                key={f.key}
                data-favorite-row={f.key}
                style={{ background: count > 0 ? COLORS.surfaceAlt : COLORS.paperAlt, border: `2px solid ${count > 0 ? COLORS.amber : "transparent"}`, borderRadius: "12px", padding: "8px 10px", display: "flex", alignItems: "center", gap: "10px" }}
              >
                <EntityAvatar photoUrl={f.photoUrl} photoEmoji={f.avatarEmoji} size={44} fallbackIcon="bottle" />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div data-favorite-name style={{ fontWeight: 600, fontSize: "14px", whiteSpace: "nowrap", overflowX: "auto", scrollbarWidth: "none", msOverflowStyle: "none" }}><DrinkName entry={f} /></div>
                  <div style={{ display: "flex", alignItems: "baseline", gap: "8px", marginTop: "3px", fontSize: "12.5px", color: COLORS.inkSoft }}>
                    {volumeLabel(f.volumeCl, f.type) && <span>{volumeLabel(f.volumeCl, f.type).trim()}</span>}
                    {price != null && <span data-favorite-price style={{ marginLeft: "auto", whiteSpace: "nowrap" }}><MoneyAmount jetonIcon="pink" value={price} currency={currencyOf(currency)} jetonIconSize={12} /></span>}
                  </div>
                </div>
                <span aria-hidden="true" data-favorite-bar style={{ alignSelf: "stretch", width: "2px", background: COLORS.inkSoft, opacity: 0.35, borderRadius: "1px", flexShrink: 0 }} />
                <button
                  onClick={() => toggleFavorite(f)}
                  aria-label={isFavorite ? `Retirer des favoris : ${drinkLabel(f)}` : `Remettre en favori : ${drinkLabel(f)}`}
                  aria-pressed={isFavorite}
                  data-favorite-star={isFavorite ? "on" : "off"}
                  style={{ background: "none", border: "none", cursor: "pointer", padding: "4px", display: "flex", flexShrink: 0 }}
                >
                  <NavIcon name="star" size={20} color={COLORS.amber} filled={isFavorite} />
                </button>
                <span aria-hidden="true" data-favorite-star-bar style={{ alignSelf: "stretch", width: "2px", background: COLORS.inkSoft, opacity: 0.35, borderRadius: "1px", flexShrink: 0 }} />
                {/* Déjà dans la commande : le « + » est grisé (la quantité se règle dans la commande). */}
                <button
                  onClick={() => addFavorite(f)}
                  disabled={count > 0}
                  aria-label={`Ajouter un verre : ${drinkLabel(f)}`}
                  data-favorite-add
                  data-favorite-in-order={count > 0 ? "yes" : "no"}
                  style={{ width: "32px", height: "32px", borderRadius: "50%", border: "none", background: count > 0 ? COLORS.paperAlt : COLORS.amber, color: count > 0 ? COLORS.inkSoft : COLORS.paper, opacity: count > 0 ? 0.6 : 1, fontSize: "20px", fontWeight: 700, lineHeight: 1, cursor: count > 0 ? "default" : "pointer", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, padding: 0 }}
                >
                  +
                </button>
              </div>
            );
          })}
        </div>
        {lines.length > 0 && (
          <button
            data-testid="biba-round-to-order"
            onClick={() => setView("order")}
            style={{ position: "sticky", bottom: "14px", display: "block", margin: "18px auto 0", background: COLORS.amber, color: COLORS.paper, border: "none", borderRadius: "999px", padding: "10px 18px", fontWeight: 700, fontSize: "13.5px", cursor: "pointer", boxShadow: "0 4px 14px rgba(0,0,0,0.35)" }}
          >
            Commande ({total}){totalPrice != null && (<> · <MoneyAmount jetonIcon="pink" value={totalPrice} currency={totalCurrency} jetonIconSize={13} /></>)}
          </button>
        )}
      </div>
    );
  }

  const nearbyHidden = venueResults.length > 0 || venueQuery.trim().length >= 2;

  return (
    <div ref={rootRef} style={{ padding: "8px 20px 28px", display: "flex", flexDirection: "column", flex: 1 }}>
      <PageHeader onBack={onBack} />
      <div style={{ display: "flex", alignItems: "center", gap: "10px", margin: "4px 0 18px 0" }}>
        <span style={{ width: "4px", height: "22px", borderRadius: "2px", background: COLORS.amber, flexShrink: 0 }} />
        <h1 data-testid="biba-round-title" style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "22px", margin: 0, lineHeight: 1 }}>
          <span style={{ color: COLORS.ink }}>Biba</span>
          <span style={{ color: COLORS.amber }}>Round</span>
        </h1>
      </div>

      {/* Le lieu, facultatif : un lien discret tant qu'il n'y en a pas, puis le lieu choisi, avec le bouton de sa carte et sa croix. */}
      <div data-testid="biba-round-venue" style={{ marginBottom: "12px" }}>
        {venue ? (
          <div style={{ ...cardStyle, padding: "8px 6px 8px 10px", display: "flex", alignItems: "center", gap: "10px" }}>
            <EntityAvatar photoUrl={venue.profilePhotoUrl} photoEmoji={venue.avatarEmoji} size={32} />
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ fontWeight: 700, fontSize: "14px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{venue.name}</div>
              {venue.city && <div style={{ fontSize: "12px", color: COLORS.inkSoft, marginTop: "1px" }}>{venue.city}</div>}
            </div>
            {hasMenu && (
              <button data-testid="biba-round-open-menu" onClick={() => setView("menu")} style={{ ...textButtonStyle, color: COLORS.amber, display: "flex", alignItems: "center", gap: "2px", padding: "6px 2px", flexShrink: 0 }}>
                Carte
                <NavIcon name="chevron-right" size={14} color={COLORS.amber} />
              </button>
            )}
            <button onClick={removeVenue} aria-label="Retirer le lieu" style={{ background: "none", border: "none", cursor: "pointer", padding: "6px", display: "flex", flexShrink: 0 }}>
              <NavIcon name="x" size={16} color={COLORS.inkSoft} />
            </button>
          </div>
        ) : venueSearchOpen ? (
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "10px", background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "12px", padding: "10px 14px", boxSizing: "border-box" }}>
              <NavIcon name="map-pin" size={17} color={COLORS.inkSoft} />
              <input
                ref={venueSearchRef}
                type="text"
                value={venueQuery}
                onChange={(e) => setVenueQuery(e.target.value)}
                aria-label="Chercher un lieu"
                placeholder="Chercher un lieu..."
                style={{ flex: 1, minWidth: 0, border: "none", background: "none", color: COLORS.ink, fontSize: "14px", outline: "none" }}
              />
              <button onClick={closeVenueSearch} aria-label="Fermer la recherche de lieu" style={{ background: "none", border: "none", cursor: "pointer", padding: "2px", display: "flex" }}>
                <NavIcon name="x" size={16} color={COLORS.inkSoft} />
              </button>
            </div>
            {/* Les lieux proches : la même suggestion que partout dans l'app (la position n'est demandée qu'à l'appui sur le bouton). Cachée, sans être démontée, pendant une recherche. */}
            <div data-testid="biba-round-nearby" style={{ display: nearbyHidden ? "none" : "block", marginTop: "8px" }}>
              <NearbyVenueSuggestions onPick={chooseVenue} selectedVenueId={null} />
            </div>
            {venueResults.length > 0 && (
              <div style={{ display: "flex", flexDirection: "column", gap: "6px", marginTop: "8px" }}>
                {venueResults.map((v) => (
                  <button
                    key={v.id}
                    onClick={() => chooseVenue(v)}
                    data-venue-result={v.id}
                    style={{ ...cardStyle, textAlign: "left", color: COLORS.ink, padding: "8px 12px", cursor: "pointer", display: "flex", alignItems: "center", gap: "10px" }}
                  >
                    <EntityAvatar photoUrl={v.profilePhotoUrl} photoEmoji={v.avatarEmoji} size={32} />
                    <span style={{ minWidth: 0, flex: 1 }}>
                      <span style={{ display: "block", fontWeight: 600, fontSize: "14px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{v.name}</span>
                      {v.city && <span style={{ display: "block", fontSize: "12px", color: COLORS.inkSoft, marginTop: "1px" }}>{v.city}</span>}
                    </span>
                  </button>
                ))}
              </div>
            )}
            {venueSearchedFor === venueQuery.trim() && venueQuery.trim().length >= 2 && venueResults.length === 0 && (
              <p data-testid="biba-round-venue-empty" style={{ fontSize: "13px", color: COLORS.inkSoft, margin: "10px 2px 0" }}>Aucun lieu trouvé.</p>
            )}
          </div>
        ) : (
          <button onClick={openVenueSearch} style={{ ...textButtonStyle, color: COLORS.inkSoft, display: "flex", alignItems: "center", gap: "8px", padding: "4px 2px" }}>
            <NavIcon name="map-pin" size={16} color={COLORS.inkSoft} />
            Choisir un lieu
          </button>
        )}
      </div>

      <div
        data-testid="biba-round-search"
        style={{ display: "flex", alignItems: "center", gap: "10px", background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "12px", padding: "10px 14px", boxSizing: "border-box" }}
      >
        <NavIcon name="search" size={17} color={COLORS.inkSoft} />
        <input
          ref={searchRef}
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label={genericOnly ? "Rechercher un générique" : "Rechercher dans BibAtlas"}
          placeholder={genericOnly ? "Rechercher un générique" : "Rechercher dans BibAtlas"}
          style={{ flex: 1, minWidth: 0, border: "none", background: "none", color: COLORS.ink, fontSize: "14px", outline: "none" }}
        />
        <button
          onClick={() => {
            setGenericOnly((g) => !g);
            setGenericPill("all");
            setTimeout(() => searchRef.current?.focus(), 0);
          }}
          aria-label="Produits génériques seulement"
          aria-pressed={genericOnly}
          data-testid="biba-round-generic-toggle"
          style={{ background: "none", border: "none", cursor: "pointer", padding: "3px", display: "flex", flexShrink: 0, borderRadius: "8px", boxShadow: genericOnly ? `0 0 0 2px ${COLORS.amber}` : "none", opacity: genericOnly ? 1 : 0.5 }}
        >
          <img src={genericIconUrl} alt="" style={{ height: "20px", width: "auto", display: "block" }} />
        </button>
        {favorites.length > 0 && (
          <button onClick={openFavorites} aria-label="Favoris" data-testid="biba-round-open-favorites" style={{ background: "none", border: "none", cursor: "pointer", padding: "2px", display: "flex", flexShrink: 0 }}>
            <NavIcon name="star" size={20} color={COLORS.amber} filled />
          </button>
        )}
      </div>

      {/* Avec un lieu : d'abord les produits de sa carte qui correspondent (avec leurs volumes et leurs prix), puis ceux de BibAtlas. */}
      {shownMenuMatches.length > 0 && !picked && (
        <div data-testid="biba-round-menu-matches">
          {groupHeader("Carte")}
          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>{renderMenuBlocks(shownMenuMatches)}</div>
        </div>
      )}

      {shownResults.length > 0 && !picked && (
        <div>
          {genericOnly ? (
            <>
              {genericCategories.length > 1 && (
                <div data-testid="biba-round-generic-pills" style={{ display: "flex", flexWrap: "nowrap", gap: "8px", overflowX: "auto", padding: "12px 0 2px", scrollbarWidth: "none", msOverflowStyle: "none" }}>
                  {["all", ...genericCategories].map((key) => (
                    <CategoryPill key={key} label={key === "all" ? "Tous" : drinkTypeLabel(key)} active={key === shownGenericPill} onClick={() => setGenericPill(key)} />
                  ))}
                </div>
              )}
              {genericGroups.map(({ cat, items }) => (
                <div key={cat} data-generic-group={cat}>
                  {genericHeaders && groupHeader(drinkTypeLabel(cat).toUpperCase())}
                  <div style={{ display: "flex", flexDirection: "column", gap: "6px", marginTop: genericHeaders ? 0 : "8px" }}>{items.map(renderResultRow)}</div>
                </div>
              ))}
            </>
          ) : (
            <>
              {shownMenuMatches.length > 0 && groupHeader("BibAtlas")}
              <div style={{ display: "flex", flexDirection: "column", gap: "6px", marginTop: shownMenuMatches.length > 0 ? 0 : "8px" }}>{shownResults.map(renderResultRow)}</div>
            </>
          )}
        </div>
      )}

      {!genericOnly && !picked && searchedFor === query.trim() && searching && results.length === 0 && menuMatches.length === 0 && (
        <p data-testid="biba-round-empty" style={{ fontSize: "13px", color: COLORS.inkSoft, margin: "12px 2px 0" }}>Aucune boisson trouvée.</p>
      )}
      {genericOnly && !picked && genericDrinks !== null && genericList.length === 0 && (
        <p data-testid="biba-round-empty" style={{ fontSize: "13px", color: COLORS.inkSoft, margin: "12px 2px 0" }}>Aucun produit générique trouvé.</p>
      )}

      {picked && (
        <div data-testid="biba-round-picked" style={{ marginTop: "12px", background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "12px", padding: "14px" }}>
          <div style={{ fontWeight: 700, fontSize: "15px", marginBottom: "10px" }}>{picked.name}</div>
          {pickedDerivatives.length > 0 && (
            <BeerDerivativePills
              derivatives={pickedDerivatives}
              activeCode={pickedVariant}
              onChange={changePickedVariant}
              style={{ marginBottom: "12px" }}
            />
          )}
          <div style={{ display: "flex", alignItems: "flex-end", gap: "12px", marginBottom: "12px" }}>
            {hasVolume(picked.type) && (
            <div style={{ width: "72px" }}>
              <label htmlFor="biba-round-volume" style={fieldLabelStyle}>Volume (cl.)</label>
              <input
                id="biba-round-volume"
                type="text"
                inputMode="decimal"
                value={volume}
                onChange={(e) => setVolume(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") addPicked();
                }}
                style={{ ...amountInputStyle, width: "100%" }}
              />
            </div>
            )}
            {/* Facultatif : le prix payé, en euros ou en nombre de jetons. */}
            <div>
              <label htmlFor="biba-round-price" style={fieldLabelStyle}>{priceUnit === "jeton" ? "Jetons (facultatif)" : "Prix (facultatif)"}</label>
              <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                <input
                  id="biba-round-price"
                  type="text"
                  inputMode="decimal"
                  value={priceText}
                  onChange={(e) => setPriceText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") addPicked();
                  }}
                  style={{ ...amountInputStyle, width: "72px" }}
                />
                <div role="group" aria-label="Monnaie" style={{ display: "flex", height: "46px", boxSizing: "border-box", border: `2px solid ${COLORS.paperAlt}`, borderRadius: "12px", overflow: "hidden" }}>
                  {[["euro", "€"], ["jeton", "Jetons"]].map(([key, label]) => {
                    const active = priceUnit === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        aria-pressed={active}
                        aria-label={label}
                        data-price-unit={key}
                        onClick={() => setPriceUnit(key)}
                        style={{ width: "36px", border: "none", padding: 0, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", background: active ? COLORS.amber : COLORS.surface, color: active ? COLORS.paper : COLORS.ink, fontSize: "14px", fontWeight: 700 }}
                      >
                        {key === "jeton" ? <TokenPinkIcon size={14} /> : "€"}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
          <PrimaryButton onClick={addPicked} style={{ width: "100%", marginBottom: "6px" }}>
            Ajouter
          </PrimaryButton>
          <button onClick={() => setPicked(null)} style={{ ...textButtonStyle, color: COLORS.inkSoft, width: "100%" }}>
            Annuler
          </button>
        </div>
      )}

      {lines.length === 0 && lastOrder.length > 0 && !picked && !genericOnly && query.trim() === "" && (
        <div style={{ marginTop: "22px", paddingTop: "14px", borderTop: `1px solid ${COLORS.paperAlt}` }}>
          <button
            onClick={restoreLastOrder}
            data-testid="biba-round-last-order"
            aria-label="Dernière commande"
            style={{ ...textButtonStyle, display: "flex", alignItems: "center", gap: "8px", padding: "8px 0", fontSize: "14px", color: COLORS.ink }}
          >
            {/* Pas de texte : l'icône suffit, seul le nombre de verres reste (Mehdi, 2026-12-29, 12:28). Le nom reste dit aux lecteurs d'écran. */}
            <NavIcon name="repeat" size={18} color={COLORS.amber} />({lastOrder.reduce((sum, l) => sum + l.qty, 0)})
          </button>
        </div>
      )}

      {lines.length > 0 && (
        <div data-testid="biba-round-order" style={{ marginTop: "22px", paddingTop: "14px", borderTop: `1px solid ${COLORS.paperAlt}` }}>
          <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", marginBottom: "8px" }}>
            <span style={{ fontSize: "13px", fontWeight: 700, color: COLORS.inkSoft }}>Commande ({total})</span>
            {totalPrice != null && (
              <span data-testid="biba-round-total" style={{ fontSize: "14px", fontWeight: 700, color: COLORS.ink }}>
                Total <MoneyAmount jetonIcon="pink" value={totalPrice} currency={totalCurrency} jetonIconSize={13} />
              </span>
            )}
          </div>
          <div ref={orderListRef} style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            {lines.map((l) => {
              const isFavorite = favorites.some((f) => f.key === favoriteKeyOfLine(l));
              const isDragging = draggingKey === l.key;
              // Sans volume ni prix, la seconde rangée est vide : le nom se centre alors sur toute la hauteur de la ligne (Mehdi, 2026-12-29, 10:08 : « Centre le nom verticalement »).
              const hasSecondRow = !!volumeLabel(l.volumeCl, l.type) || l.price != null;
              return (
                // Une ligne sur deux rangées, pour qu'un nom long reste lisible : « le nombre ×» forme une colonne fixe (les « × » sont donc alignés, même à deux chiffres),
                // suivie d'une barre de séparation ; à droite, une colonne pour le nom (une seule ligne qui défile s'il est trop long) puis, sur la seconde rangée, le volume et le prix ; une barre de séparation ; une colonne pour « − » « + » (première rangée) et l'étoile (seconde).
                <div
                  key={l.key}
                  data-line={l.key}
                  data-dragging={isDragging ? "true" : undefined}
                  onPointerDown={onRowPointerDown(l.key)}
                  style={{
                    ...cardStyle,
                    padding: "8px 10px",
                    display: "grid",
                    gridTemplateColumns: "28px 14px 18px minmax(0, 1fr) 17px auto",
                    columnGap: 0,
                    rowGap: "4px",
                    alignItems: "center",
                    // Pas de sélection de texte ni de menu du système pendant l'appui long ; la ligne tenue ressort (cadre vert fluo, ombre, un peu plus grande).
                    userSelect: "none",
                    WebkitUserSelect: "none",
                    WebkitTouchCallout: "none",
                    transition: "transform 0.12s ease, box-shadow 0.12s ease, border-color 0.12s ease",
                    ...(isDragging ? { border: `2px solid ${COLORS.amber}`, boxShadow: "0 8px 18px rgba(0,0,0,0.5)", transform: "scale(1.02)", position: "relative", zIndex: 1, cursor: "grabbing" } : {}),
                  }}
                >
                  <span data-qty style={{ gridRow: "1 / span 2", gridColumn: 1, justifySelf: "end", paddingRight: "3px", fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "18px", color: COLORS.amber }}>{l.qty}</span>
                  <span aria-hidden="true" data-times style={{ gridRow: "1 / span 2", gridColumn: 2, fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "16px", color: COLORS.amber }}>×</span>
                  <span aria-hidden="true" data-qty-bar style={{ gridRow: "1 / span 2", gridColumn: 3, justifySelf: "center", alignSelf: "stretch", width: "2px", background: COLORS.inkSoft, opacity: 0.35, borderRadius: "1px" }} />
                  <span data-line-name style={{ gridRow: hasSecondRow ? 1 : "1 / span 2", gridColumn: 4, minWidth: 0, fontSize: "14px", fontWeight: 600, whiteSpace: "nowrap", overflowX: "auto", scrollbarWidth: "none", msOverflowStyle: "none" }}><DrinkName entry={l} /></span>
                  <div style={{ gridRow: 1, gridColumn: 6, justifySelf: "end" }}>
                    <Stepper name={drinkLabel(l)} onMinus={() => changeQty(l.key, -1)} onPlus={() => changeQty(l.key, 1)} />
                  </div>
                  {hasSecondRow && (
                    <span style={{ gridRow: 2, gridColumn: 4, display: "flex", alignItems: "baseline", gap: "8px", fontSize: "12.5px", color: COLORS.inkSoft, minWidth: 0 }}>
                      {volumeLabel(l.volumeCl, l.type) && <span>{volumeLabel(l.volumeCl, l.type).trim()}</span>}
                      {l.price != null && <span data-line-price style={{ marginLeft: "auto", whiteSpace: "nowrap" }}><MoneyAmount jetonIcon="pink" value={l.qty * l.price} currency={lineCurrency(l)} jetonIconSize={12} /></span>}
                    </span>
                  )}
                  <span aria-hidden="true" data-controls-bar style={{ gridRow: "1 / span 2", gridColumn: 5, justifySelf: "center", alignSelf: "stretch", width: "2px", background: COLORS.inkSoft, opacity: 0.35, borderRadius: "1px" }} />
                  {canFavorite(l) && (
                    <button
                      onClick={() => toggleFavoriteLine(l)}
                      aria-label={isFavorite ? `Retirer des favoris : ${drinkLabel(l)}` : `Mettre en favori : ${drinkLabel(l)}`}
                      aria-pressed={isFavorite}
                      data-line-star
                      style={{ gridRow: 2, gridColumn: 6, justifySelf: "end", background: "none", border: "none", cursor: "pointer", padding: "2px 0", width: "28px", display: "flex", justifyContent: "center" }}
                    >
                      <NavIcon name="star" size={20} color={COLORS.amber} filled={isFavorite} />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", marginTop: "10px" }}>
            <button onClick={clearOrder} aria-label="Effacer la commande" data-testid="biba-round-clear" style={iconButtonStyle}>
              <NavIcon name="trash" size={20} color={COLORS.pinkFluo} />
            </button>
          </div>
          <div data-testid="biba-round-generate-ticket">
            <PrimaryButton onClick={() => setView("ticket")} style={{ marginTop: "16px", width: "100%" }}>
              Générer le ticket
            </PrimaryButton>
          </div>
        </div>
      )}
    </div>
  );
}
