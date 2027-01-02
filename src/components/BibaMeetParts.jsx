// ============================================================
// BibaMeet : les petites pièces communes à « Mes propositions » et au jour J (voir docs/BIBAMEET.md) : la carte, la photo ronde, le petit bouton rond, la pastille,
// le lieu et le moment.
// ============================================================
import React from "react";
import { COLORS } from "../constants.js";
import { NavIcon } from "./icons.jsx";
import { meetWhen } from "../data/bibaMeet.js";

export const cardStyle = { background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "14px", padding: "14px 16px" };

export function Avatar({ url, size }) {
  return (
    <div style={{ width: `${size}px`, height: `${size}px`, borderRadius: "50%", background: COLORS.paperAlt, display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden", flexShrink: 0 }}>
      {url ? <img src={url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <NavIcon name="default-avatar" size={Math.round(size * 0.56)} color={COLORS.amber} />}
    </div>
  );
}

const ICON_SIZES = { check: 17, send: 16, "map-pin-check": 18, "shield-check": 17 };

// Un petit bouton rond : ✓ (accepter), croix (refuser, annuler, retirer), l'avion de BibaPing (la conversation), le check du lieu (le jour J)…
// `icon` : une icône à soi (un élément) à la place d'une icône de l'app.
export function RoundIcon({ name, label, accent, onClick, disabled, dataKey, iconColor, icon, dataAttr = "data-mine-act" }) {
  return (
    <button
      type="button"
      {...{ [dataAttr]: dataKey }}
      title={label}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      style={{ width: "36px", height: "36px", padding: 0, borderRadius: "50%", border: `2px solid ${accent ? COLORS.amber : COLORS.paperAlt}`, background: "none", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, cursor: disabled ? "default" : "pointer", opacity: disabled ? 0.5 : 1, color: iconColor || (accent ? COLORS.amber : COLORS.inkSoft) }}
    >
      {icon || <NavIcon name={name} size={ICON_SIZES[name] || 14} color={iconColor || (accent ? COLORS.amber : COLORS.inkSoft)} />}
    </button>
  );
}

export function Pill({ children, accent, dataKey }) {
  return (
    <span data-mine-pill={dataKey} style={{ border: `1.5px solid ${accent ? COLORS.amber : COLORS.paperAlt}`, color: accent ? COLORS.amber : COLORS.inkSoft, borderRadius: "999px", padding: "2px 10px", fontSize: "12px", fontWeight: 700 }}>
      {children}
    </span>
  );
}

export function WhereWhen({ venue, startsAt }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
        <span style={{ display: "flex", flexShrink: 0 }}><NavIcon name="map-pin" size={16} color={COLORS.amber} /></span>
        <span data-mine-venue style={{ fontSize: "14.5px", fontWeight: 700, color: COLORS.ink, minWidth: 0 }}>{venue}</span>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
        <span style={{ display: "flex", flexShrink: 0 }}><NavIcon name="clock" size={16} color={COLORS.amber} /></span>
        <span data-mine-when style={{ fontSize: "14px", color: COLORS.ink }}>{meetWhen(startsAt)}</span>
      </div>
    </div>
  );
}
