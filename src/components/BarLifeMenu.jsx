// ============================================================
// BarLife (BibaPlay) : la carte des boissons et les collections (2026-12-31). Une étagère par famille ; toucher une étagère montre ses boissons, toucher une boisson ouvre sa fiche.
// Dessins inventés (aucune marque) : la couleur vient de l'identifiant du produit ; vert fluo = ajouté à BibAtlas par la personne.
// ============================================================
import React, { useEffect, useId, useRef, useState } from "react";
import { COLORS } from "../constants.js";
import { NavIcon } from "./icons.jsx";
import { PrimaryButton, SectionTitle } from "./ui.jsx";
import { FizzToken } from "./WalletScreen.jsx";
import { Help } from "./BarLifeRules.jsx";
import { menuGain } from "../barLife.js";
import { useFizzAmounts } from "../data/fizzAmounts.js";

const GREEN = COLORS.amber;
const GOLD = COLORS.bobYellow;
const DARK = "#08131F";
const CREAM = "#F2F2E8";
// `category` : le nom de la catégorie dans BibAtlas (bouton « Découvrir »).
export const MENU_FAMILIES = [
  { key: "boissons_chaudes", name: "Boissons chaudes", category: "Boissons chaudes", colors: [CREAM, "#E2564F", "#00A5D6", "#F2C94C", "#F27A45", "#B79BE8"] },
  { key: "softs_eaux", name: "Softs et eaux", category: "Softs & Eaux", colors: ["#E2564F", "#00A5D6", "#F27A45", "#F2C94C", "#B79BE8", "#2BA35A"] },
  { key: "bieres_cidres", name: "Bières et cidres", category: "Bières & Cidres", colors: ["#8A4B22", "#D98236", "#2B7A50", "#7A1F36", "#B5432B", "#5B6880"] },
  { key: "vins_bulles", name: "Vins et bulles", category: "Vins & Bulles", colors: ["#7A1F36", "#2B5A3C", "#C9A24A", "#B5432B", "#4A2B5A", "#8A9A4A"] },
  { key: "cocktails_mocktails", name: "Cocktails et mocktails", category: "Cocktails / Mocktails", colors: ["#EF007C", "#F27A45", "#00A5D6", "#F2C94C", "#B79BE8", "#2BA35A"] },
  { key: "spiritueux", name: "Spiritueux", category: "Spiritueux", colors: ["#D98236", "#C9A24A", "#8A4B22", "#2B7A50", "#00A5D6", "#B5432B"] },
];
const colorOf = (item, family) => (item.mine ? GREEN : family.colors[[...String(item.id)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % family.colors.length]);

// Une boisson dessinée dans une case de 40 × 64, posée en bas. `item` absent : la place vide, en pointillé.
function Drink({ family, item }) {
  const c = item ? colorOf(item, family) : "none";
  const label = item && item.mine ? DARK : CREAM;
  const line = item ? null : { stroke: "#C9A27A", strokeWidth: 1.6, strokeDasharray: "4 4" };
  switch (family.key) {
    case "boissons_chaudes":
      return (
        <g>
          <path d="M6 32h24v12q0 14-10 14h-4q-10 0-10-14z" fill={c} {...line} />
          {item && <path d="M30 36q8 0 8 6t-9 6" fill="none" stroke={c} strokeWidth="3" />}
          {item && <rect x="3" y="61" width="30" height="3" rx="1.500" fill={c} />}
          {item && <path d="M14 27q-4-5 0-9M22 27q-4-5 0-9" fill="none" stroke={CREAM} strokeWidth="2" strokeLinecap="round" opacity="0.6" />}
        </g>
      );
    case "softs_eaux":
      return (
        <g>
          <path d="M11 18h18l3 5v36l-3 5H11l-3-5V23z" fill={c} {...line} />
          {item && <path d="M8 48l24-14v9L8 57z" fill={label} />}
        </g>
      );
    case "vins_bulles":
      return (
        <g>
          <path d="M16 4h8v18q8 5 8 14v28H8V36q0-9 8-14z" fill={c} {...line} />
          {item && <rect x="16" y="2" width="8" height="10" fill={item.mine ? DARK : "#E2564F"} />}
          {item && <rect x="8" y="42" width="24" height="12" fill={label} />}
        </g>
      );
    case "cocktails_mocktails":
      return (
        <g>
          <path d="M4 20h32L20 42z" fill={c} {...line} />
          {item && <path d="M20 42v18M11 62h18" stroke={CREAM} strokeWidth="3" />}
          {item && <circle cx="31" cy="18" r="5" fill={item.mine ? DARK : GOLD} />}
        </g>
      );
    case "spiritueux":
      return (
        <g>
          <path d="M16 14h8v10h6q3 0 3 4v36H7V28q0-4 3-4h6z" fill={c} {...line} />
          {item && <rect x="15" y="9" width="10" height="7" fill={item.mine ? DARK : "#A87B4F"} />}
          {item && <rect x="7" y="38" width="26" height="14" fill={label} />}
        </g>
      );
    default:
      return (
        <g>
          <path d="M15 10h10v14q7 5 7 13v27H8V37q0-8 7-13z" fill={c} {...line} />
          {item && <rect x="14" y="6" width="12" height="5" rx="1" fill={item.mine ? DARK : "#F2C94C"} />}
          {item && <rect x="8" y="42" width="24" height="12" fill={label} />}
        </g>
      );
  }
}

// Le rond-profil de la fiche BibAtlas quand il existe (demande de Mehdi, 2027-01-01, 22:25), sinon le dessin. Cercle vert : ajouté à BibAtlas par moi.
function Bottle({ family, item, alone = false }) {
  const [broken, setBroken] = useState(false);
  const clip = useId();
  const photo = item && item.photo && !broken;
  // `alone` : seule dans sa case (la liste d'une étagère), la photo y est plus grande.
  const frame = (content) => (alone ? <svg width={photo ? 66 : 40} height="66" viewBox={photo ? "-3 19 46 46" : "0 0 40 66"} aria-hidden="true">{content}</svg> : content);
  if (!photo) return frame(<Drink family={family} item={item} />);
  return frame(
    <g data-bar-photo transform={alone ? undefined : "translate(0 -11)"}>
      <clipPath id={clip}><circle cx="20" cy="42" r="20.500" /></clipPath>
      <circle cx="20" cy="42" r="22" fill={item.mine ? GREEN : CREAM} />
      <image href={item.photo} x="-0.500" y="21.500" width="41" height="41" preserveAspectRatio="xMidYMid slice" clipPath={`url(#${clip})`} onError={() => setBroken(true)} />
    </g>
  );
}

const Dots = ({ item }) => (
  <span role="img" aria-label={`${1 + (item.rated ? 1 : 0) + (item.done ? 1 : 0)} points sur 3`} style={{ display: "inline-flex", gap: "4px" }}>
    {[true, item.rated, item.done].map((on, i) => <span key={i} style={{ width: "9px", height: "9px", borderRadius: "50%", background: on ? GREEN : COLORS.paperAlt }} />)}
  </span>
);

// La collection en cours d'une famille : la première pas encore finie, sinon la dernière. Les spiritueux n'en ont pas.
const tierOf = (menu, key) => {
  const list = menu.collections.filter((c) => c.key.startsWith(`${key}:`));
  return list.find((c) => c.have < c.goal) || list[list.length - 1] || null;
};
const waiting = (c) => c.have >= c.goal && !c.paid; // terminée, payée au prochain jour (une collection payée par jour)

function CollectionRow({ c }) {
  const { collection } = useFizzAmounts();
  const full = c.have >= c.goal;
  return (
    <div data-bar-collection={c.key} style={{ padding: "10px 0", borderTop: `1px solid ${COLORS.paperAlt}` }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", fontSize: "14px" }}>
        <span style={{ fontWeight: 600 }}>{c.name}</span>
        <span style={{ display: "inline-flex", alignItems: "center", gap: "8px", flexShrink: 0 }}>
          <span style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 900, color: full ? GREEN : COLORS.ink }}>{c.have} / {c.goal}</span>
          {c.paid ? <NavIcon name="check" size={16} color={GREEN} /> : collection > 0 && (
            <span style={{ display: "inline-flex", alignItems: "center", gap: "4px", fontFamily: "'Urbanist', sans-serif", fontWeight: 900, color: GREEN }}>
              <FizzToken size={15} />+ {collection}
            </span>
          )}
        </span>
      </div>
      <div style={{ height: "6px", borderRadius: "3px", background: COLORS.paperAlt, marginTop: "7px", overflow: "hidden" }}>
        <div style={{ width: `${(100 * c.have) / c.goal}%`, height: "100%", background: GREEN, borderRadius: "3px" }} />
      </div>
      {waiting(c) && collection > 0 && <div style={{ fontSize: "12px", color: COLORS.inkSoft, marginTop: "5px" }}>Terminée. Tes Fizz arrivent demain.</div>}
    </div>
  );
}

export function BarMenu({ bar, menu, failed, shelf, onShelf, onOpenDrink, onDiscover, seen }) {
  // Retour d'une fiche : la boisson touchée revient au milieu de l'écran (Mehdi, 2027-01-01, 22:41).
  const back = useRef(seen);
  useEffect(() => {
    if (!menu || !back.current) return;
    const el = [...document.querySelectorAll("[data-bar-drink]")].find((e) => e.dataset.barDrink === String(back.current));
    back.current = null;
    if (el) el.scrollIntoView({ block: "center" });
  }, [menu]);
  const small = { fontSize: "13px", color: COLORS.inkSoft };
  if (!menu) {
    return <p style={{ ...small, textAlign: "center", margin: "40px 0", lineHeight: 1.5 }}>{failed ? <>Impossible de lire ta carte.<br />Réessaie dans un instant.</> : "Chargement..."}</p>;
  }
  const family = MENU_FAMILIES.find((f) => f.key === shelf);
  if (family) {
    const items = menu.items.filter((i) => i.family === family.key);
    const tier = tierOf(menu, family.key);
    const holes = tier ? Math.min(3 + ((3 - (items.length % 3)) % 3), Math.max(0, tier.goal - items.length)) : 0;
    return (
      <div style={{ padding: "12px 0 0" }}>
        <button type="button" data-bar-shelf-back onClick={() => onShelf(null)} style={{ display: "flex", alignItems: "center", gap: "8px", background: "none", border: "none", padding: "4px 0 12px", color: COLORS.ink, cursor: "pointer", fontFamily: "'Work Sans', sans-serif", fontWeight: 700, fontSize: "17px" }}>
          <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M17 4v16L7 12z" fill={GREEN} /></svg>
          {family.name}
        </button>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "10px" }}>
          {items.map((i) => (
            <button key={i.id} type="button" data-bar-drink={i.id} onClick={() => onOpenDrink(i.id)} style={{ background: COLORS.surface, border: `2px solid ${i.mine ? GREEN : COLORS.paperAlt}`, borderRadius: "12px", padding: "10px 6px", cursor: "pointer", color: COLORS.ink, display: "flex", flexDirection: "column", alignItems: "center", gap: "8px", minWidth: 0 }}>
              <Bottle family={family} item={i} alone />
              <span style={{ fontFamily: "'Work Sans', sans-serif", fontSize: "12.5px", fontWeight: 600, lineHeight: 1.2, height: "30px", overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflowWrap: "anywhere" }}>{i.name}</span>
              <Dots item={i} />
            </button>
          ))}
          {Array.from({ length: holes }, (_, k) => (
            <div key={k} style={{ border: `1.5px dashed ${COLORS.inkSoft}`, borderRadius: "12px", padding: "10px 6px", display: "flex", flexDirection: "column", alignItems: "center", gap: "8px", opacity: 0.7 }}>
              <svg width="40" height="66" viewBox="0 0 40 66" aria-hidden="true"><Drink family={family} /></svg>
              <span style={{ ...small, fontSize: "12.5px" }}>À découvrir</span>
            </div>
          ))}
        </div>
        <div style={{ margin: "16px 0", border: `1.5px solid ${COLORS.paperAlt}`, borderRadius: "12px", padding: "12px 14px", display: "flex", flexDirection: "column", gap: "9px", fontSize: "13.5px" }}>
          {[["Checké", {}], ["Noté", { rated: true }], ["Ajouté par toi, ou suggestion acceptée", { rated: true, done: true }]].map(([label, item]) => (
            <span key={label} style={{ display: "flex", alignItems: "center", gap: "12px" }}><Dots item={item} />{label}</span>
          ))}
        </div>
        {tier && <CollectionRow c={tier} />}
        <PrimaryButton onClick={() => onDiscover(family.category)} style={{ width: "100%", marginTop: "12px" }}>Découvrir dans BibAtlas</PrimaryButton>
      </div>
    );
  }
  const total = menu.items.length;
  return (
    <div style={{ paddingTop: "12px" }}>
      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: "12px", marginBottom: "12px" }}>
        <h2 style={{ fontFamily: "'Work Sans', sans-serif", margin: 0, fontSize: "17px", fontWeight: 700, display: "flex", alignItems: "center", gap: "10px" }}>{total} boisson{total > 1 ? "s" : ""}<Help about="La carte des boissons" /></h2>
        <span data-bar-menu-rate style={{ fontSize: "13.5px", fontWeight: 700, color: GREEN, whiteSpace: "nowrap" }}>+ {menuGain(bar)} Fizz par heure</span>
      </div>
      <div style={{ margin: "0 -8px", background: "#6B452F", borderRadius: "8px", padding: "8px 0 6px" }}>
        {MENU_FAMILIES.map((f) => {
          const items = menu.items.filter((i) => i.family === f.key);
          const tier = tierOf(menu, f.key);
          const slots = Array.from({ length: 7 }, (_, k) => items[k] || (tier && k < tier.goal ? null : undefined));
          return (
            <button key={f.key} type="button" data-bar-shelf={f.key} aria-label={`${f.name}, ${items.length}`} onClick={() => onShelf(f.key)} style={{ display: "block", width: "100%", background: "none", border: "none", padding: 0, cursor: "pointer" }}>
              <svg viewBox="0 0 366 108" style={{ display: "block", width: "100%", height: "auto" }} aria-hidden="true">
                <rect x="9" y="0" width="348" height="82" fill="#43292A" />
                <rect x="9" y="0" width="348" height="16" fill="#2F1C1F" />
                {slots.map((item, k) => item !== undefined && <g key={k} transform={`translate(${20 + k * 48} 18)`}><Bottle family={f} item={item || undefined} /></g>)}
                <rect y="82" width="366" height="22" fill="#D9A066" />
                <rect y="102" width="366" height="4" fill="#A87B4F" />
                <text x="16" y="98" fontFamily="'Work Sans', sans-serif" fontSize="13.500" fontWeight="700" fill="#2A1710">{f.name}</text>
                <text x="350" y="98" textAnchor="end" fontFamily="'Urbanist', sans-serif" fontSize="14.500" fontWeight="900" fill="#2A1710">{tier && tier.have < tier.goal ? `${items.length} / ${tier.goal}` : items.length}</text>
              </svg>
            </button>
          );
        })}
      </div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "8px", ...small, margin: "14px 0 20px" }}>
        <span style={{ width: "12px", height: "12px", borderRadius: "3px", background: GREEN }} />
        Ajouté à BibAtlas par toi
      </div>
      <SectionTitle><span style={{ flex: 1 }}>Collections</span><Help about="Les collections" /></SectionTitle>
      {MENU_FAMILIES.map((f) => tierOf(menu, f.key)).filter(Boolean).concat(menu.collections.filter((c) => c.kind === "theme")).map((c) => <CollectionRow key={c.key} c={c} />)}
      <PrimaryButton onClick={() => onDiscover(null)} style={{ width: "100%", marginTop: "14px" }}>Découvrir dans BibAtlas</PrimaryButton>
    </div>
  );
}
