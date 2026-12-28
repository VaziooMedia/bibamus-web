// ============================================================
// BibaRound : la prise de commande rapide d'une tournée (décidé par Mehdi, 2026-12-28).
//
// Un bloc-note, sans salon, sans compte à inviter et sans noms de personnes : on cherche une boisson dans BibAtlas (le répertoire global),
// on règle son volume, on l'ajoute, et la liste dit « 3 × Jupiler 25 cl, 2 × Coca-Cola 33 cl », à lire au comptoir. Au retour avec les verres,
// chacun reconnaît le sien : il n'y a rien d'autre à noter.
//
// La commande se garde sur le téléphone (localStorage) jusqu'à ce qu'on l'efface ; rien n'est envoyé à la base de données, rien ne va dans les statistiques.
// ============================================================
import React, { useState, useEffect, useRef } from "react";
import { COLORS, SUBTYPE_LABELS } from "../constants.js";
import { NavIcon } from "./icons.jsx";
import { PageHeader, PrimaryButton, EntityAvatar } from "./ui.jsx";
import { drinkTypeLabel, volumeUnit, formatQuantity } from "../utils.js";
import { searchDrinks } from "../data/sharedDirectories.js";
import { askConfirm } from "./ConfirmDialog.jsx";
import { notify } from "./MessageToast.jsx";

const STORAGE_KEY = "bibamus.bibaRound.v1";

// La commande gardée sur cet appareil : une ligne par produit et par volume. Une valeur illisible ou absente = commande vide.
function loadLines() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((l) => l && typeof l.key === "string" && typeof l.name === "string" && Number.isInteger(l.qty) && l.qty > 0);
  } catch {
    return [];
  }
}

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

const fieldLabelStyle = { fontSize: "12px", fontWeight: 600, color: COLORS.inkSoft, display: "block", marginBottom: "6px" };
const stepButtonStyle = { width: "26px", height: "26px", borderRadius: "7px", border: "none", fontSize: "15px", fontWeight: 700, cursor: "pointer", flexShrink: 0 };
const textButtonStyle = { background: "none", border: "none", fontSize: "13px", fontWeight: 600, cursor: "pointer", padding: "8px 4px" };

export function BibaRoundScreen({ onBack }) {
  const [lines, setLines] = useState(loadLines);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [searchedFor, setSearchedFor] = useState("");
  const [picked, setPicked] = useState(null);
  const [volume, setVolume] = useState("");
  const searchRef = useRef(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
    } catch {
      // Stockage indisponible : la commande vaut pour cette ouverture seulement.
    }
  }, [lines]);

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

  const pick = (drink) => {
    setPicked(drink);
    setVolume(defaultVolumeText(drink));
  };

  const addPicked = () => {
    if (!picked) return;
    const cl = parseVolume(volume);
    const key = `${picked.id}|${cl ?? ""}`;
    setLines((prev) => {
      const existing = prev.find((l) => l.key === key);
      if (existing) return prev.map((l) => (l.key === key ? { ...l, qty: l.qty + 1 } : l));
      return [...prev, { key, drinkId: picked.id, name: picked.name, type: picked.type, volumeCl: cl, qty: 1 }];
    });
    setPicked(null);
    setQuery("");
    setResults([]);
    setSearchedFor("");
    // Prêt pour la boisson suivante.
    setTimeout(() => searchRef.current?.focus(), 0);
  };

  const changeQty = (key, delta) => {
    setLines((prev) => prev.flatMap((l) => (l.key !== key ? [l] : l.qty + delta > 0 ? [{ ...l, qty: l.qty + delta }] : [])));
  };

  const total = lines.reduce((sum, l) => sum + l.qty, 0);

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
          aria-label="Chercher dans BibAtlas"
          placeholder="Chercher dans BibAtlas..."
          style={{ flex: 1, minWidth: 0, border: "none", background: "none", color: COLORS.ink, fontSize: "14px", outline: "none" }}
        />
      </div>

      {results.length > 0 && !picked && (
        <div style={{ display: "flex", flexDirection: "column", gap: "6px", marginTop: "8px" }}>
          {results.map((d) => (
            <button
              key={d.id}
              onClick={() => pick(d)}
              data-result={d.id}
              style={{ textAlign: "left", background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "10px", padding: "10px 12px", cursor: "pointer", display: "flex", alignItems: "center", gap: "10px", color: COLORS.ink }}
            >
              <EntityAvatar photoUrl={d.photoUrl} photoEmoji={d.avatarEmoji} size={36} fallbackIcon="bottle" />
              <span style={{ fontWeight: 600, fontSize: "14px", minWidth: 0, flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{d.name}</span>
              <span style={{ fontSize: "12px", color: COLORS.inkSoft, flexShrink: 0 }}>{SUBTYPE_LABELS[d.beverageSubtype] || drinkTypeLabel(d.type)}</span>
            </button>
          ))}
        </div>
      )}

      {!picked && searchedFor === query.trim() && query.trim().length >= 2 && results.length === 0 && (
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
              style={{ width: "100%", height: "46px", boxSizing: "border-box", padding: "0 14px", borderRadius: "12px", border: `2px solid ${COLORS.paperAlt}`, background: COLORS.surface, color: COLORS.ink, fontSize: "14px", textAlign: "center" }}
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

      {lines.length > 0 && (
        <div data-testid="biba-round-order" style={{ marginTop: "22px", paddingTop: "14px", borderTop: `1px solid ${COLORS.paperAlt}` }}>
          <div style={{ fontSize: "13px", fontWeight: 700, color: COLORS.inkSoft, marginBottom: "8px" }}>Commande ({total})</div>
          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            {lines.map((l) => (
              <div key={l.key} data-line={l.key} style={{ background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "10px", padding: "8px 10px", display: "flex", alignItems: "center", gap: "10px" }}>
                <span data-qty style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "18px", color: COLORS.amber, minWidth: "34px", flexShrink: 0 }}>{l.qty} ×</span>
                <span style={{ fontSize: "14px", fontWeight: 600, minWidth: 0, flex: 1, display: "flex", alignItems: "baseline", whiteSpace: "pre" }}>
                  <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" }}>{l.name}</span>
                  {l.volumeCl != null && <span style={{ color: COLORS.inkSoft, flexShrink: 0 }}>{volumeLabel(l.volumeCl, l.type)}</span>}
                </span>
                <div style={{ display: "flex", alignItems: "center", gap: "6px", flexShrink: 0 }}>
                  <button onClick={() => changeQty(l.key, -1)} aria-label={`Retirer un verre : ${l.name}`} style={{ ...stepButtonStyle, background: COLORS.paperAlt, color: COLORS.ink }}>
                    −
                  </button>
                  <button onClick={() => changeQty(l.key, 1)} aria-label={`Ajouter un verre : ${l.name}`} style={{ ...stepButtonStyle, background: COLORS.amber, color: COLORS.paper }}>
                    +
                  </button>
                </div>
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
