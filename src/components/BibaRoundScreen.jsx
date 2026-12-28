// ============================================================
// BibaRound : la prise de commande rapide d'une tournée (décidé par Mehdi, 2026-12-28).
//
// Un bloc-note, sans salon, sans compte à inviter et sans noms de personnes : on cherche une boisson dans BibAtlas (le répertoire global),
// on règle son volume, on l'ajoute, et la liste dit « 3 × Jupiler 25 cl, 2 × Coca-Cola 33 cl », à lire au comptoir. Au retour avec les verres,
// chacun reconnaît le sien : il n'y a rien d'autre à noter.
//
// Deuxième étape (« 3 oui » de Mehdi, 2026-12-28) : un lieu se choisit, sans y être obligé. Sa carte boissons s'affiche alors (pastilles de catégories,
// volumes et prix de la carte) : un + ajoute le verre, et le total de la commande apparaît quand tous ses verres ont un prix. Sans lieu, rien ne change.
// Les prix appartiennent au lieu : retirer ou changer de lieu les enlève de la commande (les verres restent).
//
// La commande et le lieu se gardent sur le téléphone (localStorage) jusqu'à ce qu'on les efface ; rien n'est envoyé à la base de données, rien ne va dans les statistiques.
// ============================================================
import React, { useState, useEffect, useRef, useMemo } from "react";
import { COLORS, SUBTYPE_LABELS, MENU_CATEGORIES, SERVING_MODE_LABELS } from "../constants.js";
import { NavIcon } from "./icons.jsx";
import { PageHeader, PrimaryButton, EntityAvatar } from "./ui.jsx";
import { CategoryPill } from "./PillTabs.jsx";
import {
  drinkTypeLabel,
  volumeUnit,
  formatQuantity,
  formatMoney,
  flattenMenu,
  resolveMenuItem,
  venueMenuWithFiches,
  makeSearchMatcher,
  entityNames,
} from "../utils.js";
import { searchDrinks, searchVenues, loadVenuesByIds } from "../data/sharedDirectories.js";
import { useTargetedDrinks } from "../hooks/useTargetedDrinks.js";
import { askConfirm } from "./ConfirmDialog.jsx";
import { notify } from "./MessageToast.jsx";

const STORAGE_KEY = "bibamus.bibaRound.v1";
const VENUE_STORAGE_KEY = "bibamus.bibaRound.venue.v1";

// La commande gardée sur cet appareil : une ligne par produit et par volume (et par prix quand elle vient d'une carte). Une valeur illisible ou absente = commande vide.
function loadLines() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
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

const lightVenue = (v) => ({ id: v.id, name: v.name, city: v.city || "", avatarEmoji: v.avatarEmoji || null, profilePhotoUrl: v.profilePhotoUrl || null, defaultCurrency: v.defaultCurrency || null });

const volumeLabel = (cl, type) => (cl != null ? ` ${formatQuantity(cl)} ${volumeUnit(type)}` : "");
const lineText = (l) => `${l.qty} × ${l.name}${volumeLabel(l.volumeCl, l.type)}`;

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
const menuLineKey = (d) => {
  const base = `${d.sourceDrinkId || d.id}|${d.volumeCl ?? ""}`;
  const price = priceOf(d);
  return price != null ? `${base}|${price}` : base;
};

// Retire les prix de toutes les lignes (le lieu est retiré ou change) : deux lignes qui ne se distinguaient que par leur prix n'en font plus qu'une.
const withoutPrices = (lines) =>
  lines.reduce((acc, l) => {
    const key = l.key.split("|").slice(0, 2).join("|");
    const same = acc.find((x) => x.key === key);
    if (same) same.qty += l.qty;
    else acc.push({ ...l, key, price: null });
    return acc;
  }, []);

const categoryOf = (d) => (MENU_CATEGORIES.includes(d.menuCategory) ? d.menuCategory : MENU_CATEGORIES.includes(d.type) ? d.type : "Non classé");

const fieldLabelStyle = { fontSize: "12px", fontWeight: 600, color: COLORS.inkSoft, display: "block", marginBottom: "6px" };
const stepButtonStyle = { width: "26px", height: "26px", borderRadius: "7px", border: "none", fontSize: "15px", fontWeight: 700, cursor: "pointer", flexShrink: 0 };
const textButtonStyle = { background: "none", border: "none", fontSize: "13px", fontWeight: 600, cursor: "pointer", padding: "8px 4px" };
const cardStyle = { background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "10px" };
const groupTitleStyle = { fontSize: "13px", fontWeight: 700, color: COLORS.inkSoft, margin: "16px 0 8px", display: "flex", alignItems: "center", gap: "8px" };

// Le - et le + d'une ligne (la commande, et la carte d'un lieu).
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

export function BibaRoundScreen({ onBack }) {
  const [lines, setLines] = useState(loadLines);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [searchedFor, setSearchedFor] = useState("");
  const [picked, setPicked] = useState(null);
  const [volume, setVolume] = useState("");
  // Le lieu choisi (facultatif) : `venue` = ce qui est gardé et affiché, `venueFull` = le lieu complet, avec sa carte.
  const [venue, setVenue] = useState(loadVenue);
  const [venueFull, setVenueFull] = useState(null);
  const [venueSearchOpen, setVenueSearchOpen] = useState(false);
  const [venueQuery, setVenueQuery] = useState("");
  const [venueResults, setVenueResults] = useState([]);
  const [venueSearchedFor, setVenueSearchedFor] = useState("");
  const [activePill, setActivePill] = useState("all");
  const searchRef = useRef(null);
  const venueSearchRef = useRef(null);
  const orderRef = useRef(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
    } catch {
      // Stockage indisponible : la commande vaut pour cette ouverture seulement.
    }
  }, [lines]);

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
    if (q.length < 2) {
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
  }, [query]);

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
    setVolume(defaultVolumeText(drink));
  };

  const resetSearch = () => {
    setPicked(null);
    setQuery("");
    setResults([]);
    setSearchedFor("");
  };

  const addPicked = () => {
    if (!picked) return;
    const cl = parseVolume(volume);
    const key = `${picked.id}|${cl ?? ""}`;
    setLines((prev) => {
      const existing = prev.find((l) => l.key === key);
      if (existing) return prev.map((l) => (l.key === key ? { ...l, qty: l.qty + 1 } : l));
      return [...prev, { key, drinkId: picked.id, name: picked.name, type: picked.type, volumeCl: cl, price: null, qty: 1 }];
    });
    resetSearch();
    // Prêt pour la boisson suivante.
    setTimeout(() => searchRef.current?.focus(), 0);
  };

  // Un verre de la carte du lieu : volume et prix sont ceux de la carte, rien à régler ; la recherche reste en place pour le verre suivant.
  const addMenuItem = (d) => {
    const key = menuLineKey(d);
    setLines((prev) => {
      const existing = prev.find((l) => l.key === key);
      if (existing) return prev.map((l) => (l.key === key ? { ...l, qty: l.qty + 1 } : l));
      return [...prev, { key, drinkId: d.sourceDrinkId || null, name: d.name, type: d.type, volumeCl: d.volumeCl ?? null, price: priceOf(d), qty: 1 }];
    });
  };

  const changeQty = (key, delta) => {
    setLines((prev) => prev.flatMap((l) => (l.key !== key ? [l] : l.qty + delta > 0 ? [{ ...l, qty: l.qty + delta }] : [])));
  };

  const total = lines.reduce((sum, l) => sum + l.qty, 0);
  // Le total n'est donné que si chaque verre a un prix : un total partiel serait trompeur.
  const everyLinePriced = lines.length > 0 && lines.every((l) => l.price != null);
  const totalPrice = everyLinePriced ? Math.round(lines.reduce((sum, l) => sum + l.qty * l.price, 0) * 100) / 100 : null;

  const copyOrder = async () => {
    const text = lines.map(lineText).join("\n");
    try {
      await navigator.clipboard.writeText(text);
      notify("Commande copiée", "info");
    } catch {
      notify("Impossible de copier la commande.");
    }
  };

  const clearOrder = async () => {
    const ok = await askConfirm({ title: "Effacer la commande ?", message: "Toute la liste sera vidée.", confirmLabel: "Effacer", danger: true });
    if (ok) setLines([]);
  };

  // Une ligne de la carte du lieu : le produit, son volume et son prix ; le + ajoute un verre, et la quantité déjà commandée se règle sur place.
  const renderMenuRow = (d) => {
    const key = menuLineKey(d);
    const line = lines.find((l) => l.key === key);
    const price = priceOf(d);
    const detail = [d.volumeCl != null ? `${formatQuantity(d.volumeCl)} ${volumeUnit(d.type)}` : null, SERVING_MODE_LABELS[d.servingMode]].filter(Boolean).join(" · ");
    return (
      <div key={d.id} data-menu-item={d.id} style={{ ...cardStyle, padding: "8px 10px", display: "flex", alignItems: "center", gap: "10px" }}>
        <EntityAvatar photoUrl={d.photoUrl} photoEmoji={d.avatarEmoji} size={36} fallbackIcon="bottle" />
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ fontWeight: 600, fontSize: "14px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{d.name}</div>
          {detail && <div style={{ fontSize: "12px", color: COLORS.inkSoft, marginTop: "1px" }}>{detail}</div>}
        </div>
        {price != null && <span style={{ fontSize: "13px", color: COLORS.inkSoft, flexShrink: 0 }}>{formatMoney(price, currency)}</span>}
        {line ? (
          <div style={{ display: "flex", alignItems: "center", gap: "8px", flexShrink: 0 }}>
            <span data-menu-qty style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "16px", color: COLORS.amber, minWidth: "18px", textAlign: "right" }}>{line.qty}</span>
            <Stepper name={d.name} onMinus={() => changeQty(key, -1)} onPlus={() => addMenuItem(d)} />
          </div>
        ) : (
          <button onClick={() => addMenuItem(d)} aria-label={`Ajouter un verre : ${d.name}`} style={{ ...stepButtonStyle, background: COLORS.amber, color: COLORS.paper }}>
            +
          </button>
        )}
      </div>
    );
  };

  const groupHeader = (label) => (
    <div style={groupTitleStyle}>
      <span style={{ width: "4px", height: "14px", background: COLORS.amber, borderRadius: "2px", flexShrink: 0 }} />
      {label}
    </div>
  );

  const showMenu = !!venueFull && menuItems.length > 0 && !searching && !picked;
  const menuGroups = shownPill === "all" ? categoryPills : [shownPill];

  return (
    <div style={{ padding: "8px 20px 28px", display: "flex", flexDirection: "column", flex: 1 }}>
      <PageHeader onBack={onBack} />
      <div style={{ display: "flex", alignItems: "center", gap: "10px", margin: "4px 0 18px 0" }}>
        <span style={{ width: "4px", height: "22px", borderRadius: "2px", background: COLORS.amber, flexShrink: 0 }} />
        <h1 data-testid="biba-round-title" style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "22px", margin: 0, lineHeight: 1 }}>
          <span style={{ color: COLORS.ink }}>Biba</span>
          <span style={{ color: COLORS.amber }}>Round</span>
        </h1>
      </div>

      {/* Le lieu, facultatif : un lien discret tant qu'il n'y en a pas, puis le lieu choisi avec sa croix. */}
      <div data-testid="biba-round-venue" style={{ marginBottom: "12px" }}>
        {venue ? (
          <div style={{ ...cardStyle, padding: "8px 10px", display: "flex", alignItems: "center", gap: "10px" }}>
            <EntityAvatar photoUrl={venue.profilePhotoUrl} photoEmoji={venue.avatarEmoji} size={32} />
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ fontWeight: 700, fontSize: "14px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{venue.name}</div>
              {venue.city && <div style={{ fontSize: "12px", color: COLORS.inkSoft, marginTop: "1px" }}>{venue.city}</div>}
            </div>
            <button onClick={removeVenue} aria-label="Retirer le lieu" style={{ background: "none", border: "none", cursor: "pointer", padding: "6px", display: "flex" }}>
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
          aria-label={venue ? "Chercher une boisson" : "Chercher dans BibAtlas"}
          placeholder={venue ? "Chercher une boisson..." : "Chercher dans BibAtlas..."}
          style={{ flex: 1, minWidth: 0, border: "none", background: "none", color: COLORS.ink, fontSize: "14px", outline: "none" }}
        />
      </div>

      {/* Avec un lieu : d'abord les verres de sa carte qui correspondent (avec leur prix), puis ceux de BibAtlas. */}
      {menuMatches.length > 0 && !picked && (
        <div data-testid="biba-round-menu-matches">
          {groupHeader("Carte")}
          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>{menuMatches.map(renderMenuRow)}</div>
        </div>
      )}

      {results.length > 0 && !picked && (
        <div>
          {menuMatches.length > 0 && groupHeader("BibAtlas")}
          <div style={{ display: "flex", flexDirection: "column", gap: "6px", marginTop: menuMatches.length > 0 ? 0 : "8px" }}>
            {results.map((d) => (
              <button
                key={d.id}
                onClick={() => pick(d)}
                data-result={d.id}
                style={{ ...cardStyle, textAlign: "left", color: COLORS.ink, padding: "10px 12px", cursor: "pointer", display: "flex", alignItems: "center", gap: "10px" }}
              >
                <EntityAvatar photoUrl={d.photoUrl} photoEmoji={d.avatarEmoji} size={36} fallbackIcon="bottle" />
                <span style={{ fontWeight: 600, fontSize: "14px", minWidth: 0, flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{d.name}</span>
                <span style={{ fontSize: "12px", color: COLORS.inkSoft, flexShrink: 0 }}>{SUBTYPE_LABELS[d.beverageSubtype] || drinkTypeLabel(d.type)}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {!picked && searchedFor === query.trim() && searching && results.length === 0 && menuMatches.length === 0 && (
        <p data-testid="biba-round-empty" style={{ fontSize: "13px", color: COLORS.inkSoft, margin: "12px 2px 0" }}>Aucune boisson trouvée.</p>
      )}

      {picked && (
        <div data-testid="biba-round-picked" style={{ marginTop: "12px", background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "12px", padding: "14px" }}>
          <div style={{ fontWeight: 700, fontSize: "15px", marginBottom: "10px" }}>{picked.name}</div>
          <div style={{ width: "114px", marginBottom: "12px" }}>
            <label htmlFor="biba-round-volume" style={fieldLabelStyle}>{picked.type === "Snacks" ? "Poids (g.)" : "Volume (cl.)"}</label>
            <input
              id="biba-round-volume"
              type="text"
              inputMode="decimal"
              value={volume}
              onChange={(e) => setVolume(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") addPicked();
              }}
              style={{ width: "100%", height: "46px", boxSizing: "border-box", padding: "0 14px", borderRadius: "12px", border: `2px solid ${COLORS.paperAlt}`, background: COLORS.surface, color: COLORS.ink, fontSize: "14px", outline: "none" }}
            />
          </div>
          <PrimaryButton onClick={addPicked} style={{ width: "100%", marginBottom: "6px" }}>
            Ajouter
          </PrimaryButton>
          <button onClick={() => setPicked(null)} style={{ ...textButtonStyle, color: COLORS.inkSoft, width: "100%" }}>
            Annuler
          </button>
        </div>
      )}

      {/* La carte du lieu, quand rien d'autre n'est en cours : pastilles de catégories, puis les verres. */}
      {showMenu && (
        <div data-testid="biba-round-menu" style={{ marginTop: "14px" }}>
          {categoryPills.length > 1 && (
            <div style={{ display: "flex", flexWrap: "nowrap", gap: "8px", overflowX: "auto", padding: "2px 0 6px", scrollbarWidth: "none", msOverflowStyle: "none" }}>
              {["all", ...categoryPills].map((key) => (
                <CategoryPill key={key} label={key === "all" ? "Tous" : drinkTypeLabel(key)} active={key === shownPill} onClick={() => setActivePill(key)} />
              ))}
            </div>
          )}
          {menuGroups.map((cat) => (
            <div key={cat}>
              {shownPill === "all" && categoryPills.length > 1 && groupHeader(drinkTypeLabel(cat).toUpperCase())}
              <div style={{ display: "flex", flexDirection: "column", gap: "6px", marginTop: shownPill === "all" && categoryPills.length > 1 ? 0 : "8px" }}>
                {menuItems.filter((d) => categoryOf(d) === cat).map(renderMenuRow)}
              </div>
            </div>
          ))}
          {/* Sur une longue carte, la commande est loin en bas : ce raccourci y mène et rappelle le total. */}
          {lines.length > 0 && (
            <button
              data-testid="biba-round-jump"
              onClick={() => orderRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })}
              style={{ position: "sticky", bottom: "14px", display: "block", margin: "16px auto 0", background: COLORS.amber, color: COLORS.paper, border: "none", borderRadius: "999px", padding: "10px 18px", fontWeight: 700, fontSize: "13.5px", cursor: "pointer", boxShadow: "0 4px 14px rgba(0,0,0,0.35)" }}
            >
              Commande ({total}){totalPrice != null ? ` · ${formatMoney(totalPrice, currency)}` : ""}
            </button>
          )}
        </div>
      )}

      {lines.length > 0 && (
        <div ref={orderRef} data-testid="biba-round-order" style={{ marginTop: "22px", paddingTop: "14px", borderTop: `1px solid ${COLORS.paperAlt}` }}>
          <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", marginBottom: "8px" }}>
            <span style={{ fontSize: "13px", fontWeight: 700, color: COLORS.inkSoft }}>Commande ({total})</span>
            {totalPrice != null && (
              <span data-testid="biba-round-total" style={{ fontSize: "14px", fontWeight: 700, color: COLORS.ink }}>
                Total {formatMoney(totalPrice, currency)}
              </span>
            )}
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            {lines.map((l) => (
              <div key={l.key} data-line={l.key} style={{ ...cardStyle, padding: "8px 10px", display: "flex", alignItems: "center", gap: "10px" }}>
                <span data-qty style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "18px", color: COLORS.amber, minWidth: "34px", flexShrink: 0 }}>{l.qty} ×</span>
                <span style={{ fontSize: "14px", fontWeight: 600, minWidth: 0, flex: 1, display: "flex", alignItems: "baseline", whiteSpace: "pre" }}>
                  <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" }}>{l.name}</span>
                  {l.volumeCl != null && <span style={{ color: COLORS.inkSoft, flexShrink: 0 }}>{volumeLabel(l.volumeCl, l.type)}</span>}
                </span>
                {l.price != null && (
                  <span data-line-price style={{ fontSize: "12.5px", color: COLORS.inkSoft, flexShrink: 0 }}>
                    {formatMoney(l.qty * l.price, currency)}
                  </span>
                )}
                <Stepper name={l.name} onMinus={() => changeQty(l.key, -1)} onPlus={() => changeQty(l.key, 1)} />
              </div>
            ))}
          </div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: "10px" }}>
            <button onClick={copyOrder} style={{ ...textButtonStyle, color: COLORS.amber }}>
              Copier
            </button>
            <button onClick={clearOrder} style={{ ...textButtonStyle, color: COLORS.pinkFluo }}>
              Effacer
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
