// ============================================================
// BibAtlas (« Next Drink ») — salon @Home.
//
// Chez soi, il n'y a pas de carte à télécharger ni de tournée : chacun se sert quand il en a
// envie. Tout passe donc par BibAtlas (le répertoire global) : on cherche un produit, on choisit
// son volume et son type de service (facultatifs, pré-remplis avec les valeurs par défaut de la
// fiche produit), et le verre est ajouté pour SOI seulement. Chaque verre porte le code
// de la personne qui l'a pris (event.homeDrinks) ; la liste « Mes produits » permet d'en reprendre
// un identique (+) ou de retirer le dernier (−) en cas d'erreur.
// ============================================================
import React, { useState, useEffect, useRef } from "react";
import { COLORS, SUBTYPE_LABELS } from "../constants.js";
import { EntityAvatar, PrimaryButton } from "./ui.jsx";
import { NavIcon } from "./icons.jsx";
import { AiIcon } from "./AiIcon.jsx";
import { ServiceTag } from "./ServiceTag.jsx";
import { BarcodeScannerModal } from "./BarcodeScannerModal.jsx";
import { SpiritKindToggle } from "./SpiritKindToggle.jsx";
import { BeerDerivativePills } from "./BeerDerivativePills.jsx";
import { useBeerDerivatives } from "../hooks/useBeerDerivatives.js";
import { drinkLabel, volumeAfterVariantChange } from "../beerDerivatives.js";
import { drinkTypeLabel, isHiddenByZero, findEntryForEvent, canBeShot, startsAsShot, volumeUnit, formatQuantity } from "../utils.js";
import { searchDrinks, loadDrinksByIds } from "../data/sharedDirectories.js";
import { AddAfterSearch } from "./AddAfterSearch.jsx";
import { AddDrinkOverlay } from "./AddDrinkOverlay.jsx";

const volumeLabel = (cl, type) => (cl != null ? ` ${formatQuantity(cl)} ${volumeUnit(type)}` : "");

// Type de service : même ordre et mêmes libellés que le « Type de service par défaut » de la fiche produit côté Gestion.
const SERVING_MODE_OPTIONS = [
  ["bouteille", "Bouteille"],
  ["canette", "Canette"],
  ["fut", "On Tap"],
  ["verre", "Au verre"],
  ["pet", "PET"],
  ["brique", "Brique"],
  ["carton", "Carton"],
];

// Champ « Volume (cl.) » (« Poids (g.) » pour un snack) : même gabarit (largeur, valeur centrée) que le champ de volume de BibaSolo.
const VOLUME_BLOCK_W = 114;
const encodeFieldStyle = {
  width: "100%",
  height: "46px",
  boxSizing: "border-box",
  padding: "0 14px",
  borderRadius: "12px",
  border: `2px solid ${COLORS.paperAlt}`,
  background: COLORS.surface,
  color: COLORS.ink,
  fontSize: "14px",
  textAlign: "center",
};
const fieldLabelStyle = { fontSize: "12px", fontWeight: 600, color: COLORS.inkSoft, display: "block", marginBottom: "6px" };

// Volume saisi (virgule ou point) → nombre de cl, ou null si vide ou illisible.
const parseVolume = (raw) => {
  const n = parseFloat(String(raw).replace(",", "."));
  return Number.isFinite(n) && n > 0 ? n : null;
};
// Valeurs par défaut de la fiche produit (Gestion) : volume habituel et type de service habituel.
// En shot (`asShot`) : celles du shot d'abord, puis celles du spiritueux s'il n'y en a pas pour le shot.
const positiveOrNull = (v) => {
  const n = Number(v);
  return v != null && Number.isFinite(n) && n > 0 ? n : null;
};
const defaultVolumeText = (drink, asShot = false) => {
  const n = (asShot ? positiveOrNull(drink?.defaultShotVolumeCl) : null) ?? positiveOrNull(drink?.defaultVolumeCl);
  return n != null ? String(n) : "";
};
const knownServingMode = (mode) => (SERVING_MODE_OPTIONS.some(([key]) => key === mode) ? mode : "");
const defaultServingMode = (drink, asShot = false) => (asShot ? knownServingMode(drink?.defaultShotServingMode) : "") || knownServingMode(drink?.defaultServingMode);

export function HomeServeSheet({ event, myBibroCode, myPaused, zeroMode, zeroStrict = false, onServe, onRemove, onClose, breweriesDirectory = [], brandsDirectory = [] }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [picked, setPicked] = useState(null);
  const [volume, setVolume] = useState("");
  const [servingMode, setServingMode] = useState("");
  // Spiritueux dont la fiche a la case « Shot » : pris en shot ou non (au départ : le choix par défaut de la fiche).
  const [asShot, setAsShot] = useState(false);
  // Dérivé de la bière choisie (Mazout, Tango…) : aucune pastille active au départ = la bière telle quelle. Les dérivés proposés sont ceux
  // cochés sur la fiche du produit dans la gestion ; le verre reste le produit de base, seule l'énergie change.
  const [variantCode, setVariantCode] = useState(null);
  const [justAdded, setJustAdded] = useState(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scanNotice, setScanNotice] = useState(null);

  // Le texte pour lequel la recherche a répondu : tant qu'il n'est pas celui du champ, la réponse n'est pas à jour, et le cadre « Ce produit n'est pas encore
  // présent sur BibAtlas ? » ne s'affiche pas. addDrinkName : « Ajouter un produit » ouvert par-dessus la fenêtre (le texte tapé, ou null quand fermé).
  const [searchedFor, setSearchedFor] = useState("");
  const [addDrinkName, setAddDrinkName] = useState(null);
  const queryText = query.trim();
  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setResults([]);
      setSearchedFor("");
      return undefined;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      // Sans limite explicite : la limite par défaut de searchDrinks, la même que la barre de recherche BibAtlas et « Ajouter un Produit »
      // de BibaSolo, pour que tous les produits trouvés s'affichent (une limite à 8 laissait croire qu'il n'y en avait que 8).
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

  // Les dérivés de la bière choisie ; un dérivé n'est actif que s'il fait partie de ceux proposés pour ce produit.
  const { forProduct: derivativesFor } = useBeerDerivatives(picked ? [picked.id] : []);
  // Pris en Shot, un spiritueux n'a pas de dérivé (Coca, Tonic… ne concernent que le verre de spiritueux).
  const derivatives = picked && !asShot ? derivativesFor(picked.id) : [];
  const activeVariant = derivatives.some((d) => d.code === variantCode) ? variantCode : null;
  // Un spiritueux « en dérivé » est un verre rempli : si la fiche donne le volume du verre pour ce dérivé (Vodka + Red Bull = 20 cl), le champ Volume
  // le prend ; on revient au volume d'avant en décochant (sauf si la personne a corrigé le volume entre-temps).
  const volumeBeforeVariant = useRef("");
  const chooseVariant = (code) => {
    const next = derivatives.find((d) => d.code === code) || null;
    const previous = derivatives.find((d) => d.code === activeVariant) || null;
    if (next?.volumeCl != null && previous?.volumeCl == null) volumeBeforeVariant.current = volume;
    setVolume(volumeAfterVariantChange({ currentText: volume, previous, next, volumeAvant: volumeBeforeVariant.current }));
    setVariantCode(code);
  };

  // BibaZERO actif : les boissons alcoolisées ne sont pas proposées, comme dans une tournée.
  const visibleResults = zeroMode ? results.filter((d) => !isHiddenByZero(d, zeroStrict)) : results;

  // Mes verres, regroupés par produit (et volume), dans l'ordre où je les ai pris.
  const mine = (event.homeDrinks || []).filter((h) => h.code === myBibroCode);
  const groups = [];
  mine.forEach((h) => {
    const existing = groups.find((g) => g.drinkId === h.drinkId);
    if (existing) {
      existing.count += 1;
      existing.lastServeId = h.id;
    } else {
      const entry = findEntryForEvent(event, h.drinkId);
      groups.push({ drinkId: h.drinkId, entry, count: 1, lastServeId: h.id });
    }
  });

  const pick = (drink) => {
    setPicked(drink);
    setVariantCode(null);
    // Spiritueux ou Shot : le choix par défaut de la fiche (seul un spiritueux avec la case « Shot » peut être un shot).
    const shot = startsAsShot(drink);
    setAsShot(shot);
    // Le volume et le type de service habituels du produit (fiche produit, côté Gestion ; ceux du shot s'il commence en shot) s'ils sont connus, sinon vides — on peut passer.
    setVolume(defaultVolumeText(drink, shot));
    setServingMode(defaultServingMode(drink, shot));
  };

  // Changer de choix Spiritueux / Shot remet le volume et le type de service par défaut de ce choix.
  const changeKind = (shot) => {
    if (shot === asShot) return;
    setAsShot(shot);
    setVariantCode(null); // le dérivé choisi pour le verre ne suit pas le passage en Shot (ni le retour)
    setVolume(defaultVolumeText(picked, shot));
    setServingMode(defaultServingMode(picked, shot));
  };

  const confirm = () => {
    if (!picked || myPaused) return;
    const cl = parseVolume(volume);
    onServe(picked, { volumeCl: cl, servingMode, asShot: canBeShot(picked) && asShot, variantCode: activeVariant });
    setJustAdded(`${drinkLabel({ name: picked.name, variantName: activeVariant ? derivatives.find((d) => d.code === activeVariant)?.name : null })}${volumeLabel(cl, picked.type)}`);
    setPicked(null);
    setQuery("");
    setResults([]);
  };

  const again = (entry) => {
    if (myPaused || !entry?.sourceDrinkId) return;
    // « Reprendre » un verre en dérivé reprend le même dérivé (s'il existe encore).
    onServe({ id: entry.sourceDrinkId, name: entry.name, kcalPer100ml: entry.kcalPer100ml }, { volumeCl: entry.volumeCl ?? null, servingMode: entry.servingMode || "", asShot: entry.menuCategory === "Shots", variantCode: entry.variantName && entry.menuCategory !== "Shots" ? entry.variantCode : null });
    setJustAdded(`${drinkLabel(entry)}${volumeLabel(entry.volumeCl, entry.type)}`);
  };

  // Une boisson reconnue par la lecture d'étiquette (IA) se choisit comme un résultat de recherche. BibaZERO actif : une boisson
  // alcoolisée n'est pas proposée, ici non plus — on le dit plutôt que de ne rien faire.
  const pickScanned = async (drinkId) => {
    setScannerOpen(false);
    const [drink] = await loadDrinksByIds([drinkId]);
    if (!drink) return;
    if (zeroMode && isHiddenByZero(drink, zeroStrict)) {
      setScanNotice("BibaZERO actif : cette boisson contient de l'alcool, elle n'est pas proposée.");
      return;
    }
    setScanNotice(null);
    pick(drink);
  };

  return (
    <>
      <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "flex-end", zIndex: 50 }} onClick={onClose}>
        <div
          style={{ background: COLORS.paper, width: "100%", maxHeight: "88vh", overflowY: "auto", borderRadius: "16px 16px 0 0", padding: "20px", boxSizing: "border-box" }}
          onClick={(e) => e.stopPropagation()}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "14px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <span style={{ width: "4px", height: "20px", borderRadius: "2px", background: COLORS.amber, flexShrink: 0 }} />
              <div data-testid="home-serve-title" style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "20px" }}>
                <span style={{ color: COLORS.ink }}>Bib</span>
                <span style={{ color: COLORS.amber }}>Atlas</span>
              </div>
            </div>
            <button onClick={onClose} aria-label="Fermer" style={{ background: "none", border: "none", color: COLORS.inkSoft, fontSize: "24px", lineHeight: 1, cursor: "pointer", padding: "0 4px" }}>
              ×
            </button>
          </div>

          {myPaused && (
            <p style={{ fontSize: "12px", color: COLORS.bobYellow, margin: "0 0 12px 0" }}>Tu es en pause. Reprends depuis le BibaRoom pour pouvoir te servir.</p>
          )}
          {zeroMode && !myPaused && (
            <p style={{ fontSize: "12px", color: COLORS.bobYellow, margin: "0 0 12px 0" }}>{zeroStrict ? "BibaZERO actif : seules les boissons à 0,0 % sont proposées." : "BibaZERO actif : les boissons alcoolisées ne sont pas proposées."}</p>
          )}

          {scanNotice && (
            <p role="status" style={{ fontSize: "12px", color: COLORS.bobYellow, margin: "0 0 12px 0" }}>{scanNotice}</p>
          )}

          <div
            data-testid="home-serve-search"
            style={{
              display: "flex",
              alignItems: "center",
              gap: "10px",
              background: COLORS.surface,
              border: `2px solid ${COLORS.paperAlt}`,
              borderRadius: "12px",
              padding: "10px 14px",
              boxSizing: "border-box",
              opacity: myPaused ? 0.5 : 1,
            }}
          >
            <NavIcon name="search" size={17} color={COLORS.inkSoft} />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Chercher dans BibAtlas..."
              disabled={myPaused}
              style={{ flex: 1, minWidth: 0, border: "none", background: "none", color: COLORS.ink, fontSize: "14px", outline: "none" }}
            />
            <span style={{ width: "1px", height: "20px", background: COLORS.paperAlt, flexShrink: 0 }} />
            <button
              onClick={() => setScannerOpen(true)}
              disabled={myPaused}
              aria-label="Chercher avec l'IA"
              data-testid="home-serve-ai"
              style={{ background: "none", border: "none", cursor: myPaused ? "default" : "pointer", padding: 0, flexShrink: 0, display: "flex" }}
            >
              <AiIcon size={28} bleed />
            </button>
          </div>

          {visibleResults.length > 0 && !picked && (
            <div style={{ display: "flex", flexDirection: "column", gap: "6px", marginTop: "8px" }}>
              {visibleResults.map((d) => (
                <button
                  key={d.id}
                  onClick={() => pick(d)}
                  style={{ textAlign: "left", background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "10px", padding: "10px 12px", cursor: "pointer", display: "flex", alignItems: "center", gap: "10px" }}
                >
                  <EntityAvatar photoUrl={d.photoUrl} photoEmoji={d.avatarEmoji} size={36} fallbackIcon="bottle" />
                  <span style={{ fontWeight: 600, fontSize: "14px", minWidth: 0, flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{d.name}</span>
                  <span style={{ fontSize: "12px", color: COLORS.inkSoft, flexShrink: 0 }}>{SUBTYPE_LABELS[d.beverageSubtype] || drinkTypeLabel(d.type)}</span>
                </button>
              ))}
            </div>
          )}

          {/* Le produit n'existe pas encore sur BibAtlas : même proposition que dans la recherche générale, avec le nom tapé déjà dans l'assistant. */}
          {!picked && !myPaused && searchedFor === queryText && queryText.length >= 2 && (
            <div style={{ marginTop: "12px" }} data-add-drink="1">
              <AddAfterSearch query={queryText} onAdd={setAddDrinkName} noun="produit" label="Proposer une boisson" />
            </div>
          )}

          {picked && (
            <div style={{ marginTop: "12px", background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "12px", padding: "14px" }}>
              <div style={{ fontWeight: 700, fontSize: "15px", marginBottom: "10px" }}>{picked.name}</div>
              {/* Spiritueux ou Shot : seulement pour un spiritueux dont la fiche a la case « Shot ». */}
              {canBeShot(picked) && <SpiritKindToggle asShot={asShot} onChange={changeKind} style={{ marginBottom: "12px" }} />}
              {/* Bière dont la fiche a des dérivés (Mazout, Tango…) : pastilles arrondies comme celles de BibaRoom ; aucune active = la bière telle quelle */}
              {derivatives.length > 0 && <BeerDerivativePills derivatives={derivatives} activeCode={activeVariant} onChange={chooseVariant} style={{ marginBottom: "12px" }} />}
              <div style={{ display: "flex", alignItems: "flex-start", gap: "12px", marginBottom: "12px" }}>
                <div data-encode="volume" style={{ flex: `0 0 ${VOLUME_BLOCK_W}px`, minWidth: 0 }}>
                  <label htmlFor="home-serve-volume" style={fieldLabelStyle}>{picked.type === "Snacks" ? "Poids (g.)" : "Volume (cl.)"}</label>
                  <input
                    id="home-serve-volume"
                    type="text"
                    inputMode="decimal"
                    value={volume}
                    onChange={(e) => setVolume(e.target.value)}
                    placeholder="00"
                    style={encodeFieldStyle}
                  />
                </div>
                <div data-encode="service" style={{ flex: 1, minWidth: 0 }}>
                  <label htmlFor="home-serve-service" style={fieldLabelStyle}>Type de service</label>
                  <select
                    id="home-serve-service"
                    value={servingMode}
                    onChange={(e) => setServingMode(e.target.value)}
                    style={{ ...encodeFieldStyle, textAlign: "left" }}
                  >
                    <option value="">Non défini</option>
                    {SERVING_MODE_OPTIONS.map(([key, label]) => (
                      <option key={key} value={key}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <PrimaryButton onClick={confirm} disabled={myPaused} style={{ width: "100%", marginBottom: "6px" }}>
                Me servir
              </PrimaryButton>
              <button onClick={() => setPicked(null)} style={{ background: "none", border: "none", color: COLORS.inkSoft, fontSize: "13px", cursor: "pointer", width: "100%", padding: "8px" }}>
                Annuler
              </button>
            </div>
          )}

          {justAdded && !picked && (
            <p role="status" style={{ fontSize: "13px", color: COLORS.amber, fontWeight: 700, margin: "12px 0 0 0" }}>
              ✓ Ajouté : {justAdded}
            </p>
          )}

          {groups.length > 0 && (
            <div style={{ marginTop: "18px", paddingTop: "14px", borderTop: `1px solid ${COLORS.paperAlt}` }}>
              <div style={{ fontSize: "13px", fontWeight: 700, color: COLORS.inkSoft, marginBottom: "8px" }}>Mes produits ({mine.length})</div>
              <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                {groups.map((g) => (
                  <div key={g.drinkId} style={{ background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "10px", padding: "8px 10px", display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
                    <span style={{ fontSize: "13px", fontWeight: 600, minWidth: 0, display: "flex", flexDirection: "column", whiteSpace: "pre" }}>
                      {/* Le nom se coupe par « … » si besoin ; le volume reste toujours visible. */}
                      <span style={{ display: "flex", alignItems: "baseline", minWidth: 0 }}>
                        <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" }}>{drinkLabel(g.entry) || "Boisson"}</span>
                        {g.entry?.volumeCl != null && <span style={{ color: COLORS.amber, fontWeight: 700, flexShrink: 0 }}>{volumeLabel(g.entry.volumeCl, g.entry.type)}</span>}
                      </span>
                      {/* Le type de service (et « Shot » pour un shot), en petites pastilles sur la ligne du dessous. */}
                      <ServiceTag mode={g.entry?.servingMode} shot={g.entry?.menuCategory === "Shots"} />
                    </span>
                    <div style={{ display: "flex", alignItems: "center", gap: "6px", flexShrink: 0 }}>
                      <button
                        onClick={() => onRemove(g.lastServeId)}
                        aria-label={`Retirer un verre : ${drinkLabel(g.entry) || "Boisson"}`}
                        style={{ width: "22px", height: "22px", borderRadius: "6px", border: "none", background: COLORS.paperAlt, fontSize: "13px", fontWeight: 700, cursor: "pointer" }}
                      >
                        −
                      </button>
                      <span style={{ fontFamily: "'Urbanist', sans-serif", fontSize: "13px", minWidth: "12px", textAlign: "center" }}>{g.count}</span>
                      <button
                        onClick={() => again(g.entry)}
                        disabled={myPaused || !g.entry?.sourceDrinkId}
                        aria-label={`Reprendre : ${drinkLabel(g.entry) || "Boisson"}`}
                        style={{ width: "22px", height: "22px", borderRadius: "6px", border: "none", background: myPaused ? COLORS.paperAlt : COLORS.amber, color: myPaused ? COLORS.inkSoft : COLORS.paper, fontSize: "13px", fontWeight: 700, cursor: myPaused ? "default" : "pointer" }}
                      >
                        +
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <button onClick={onClose} style={{ background: "none", border: "none", color: COLORS.inkSoft, fontSize: "13px", cursor: "pointer", width: "100%", padding: "14px 8px 4px" }}>
            Fermer
          </button>
        </div>
      </div>
      {scannerOpen && <BarcodeScannerModal myBibroCode={myBibroCode} onClose={() => setScannerOpen(false)} onFoundDrink={pickScanned} />}
      {/* Le produit tout juste créé (ou le produit déjà présent que la personne a touché dans l'assistant) se choisit comme une boisson reconnue par le scan :
          il ne reste que le volume et le type de service. BibaZERO actif : un produit alcoolisé n'est pas proposé, et on le dit (même message que pour le scan). */}
      {addDrinkName !== null && (
        <AddDrinkOverlay initialName={addDrinkName} breweriesDirectory={breweriesDirectory} brandsDirectory={brandsDirectory} onClose={() => setAddDrinkName(null)} onChosen={pickScanned} />
      )}
    </>
  );
}
