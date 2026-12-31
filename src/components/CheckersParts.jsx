// ============================================================
// Petits composants communs aux écrans du jeu de dames (The Checkers Game) : le damier (CheckersScreen.jsx) et les écrans du mode en ligne (CheckersOnline.jsx).
// ============================================================
import React from "react";
import { COLORS } from "../constants.js";
import { NavIcon } from "./icons.jsx";
import { usePlayGameName } from "../data/playGames.js";

export const NAVY = "#0D1B2A";

// La petite icône ronde de la carte du jeu dans BibaPlay (et du titre) : un pion à anneau, sur fond bleu nuit, vert fluo comme les autres.
export function CheckersDisc({ size = 24 }) {
  return (
    <span style={{ display: "block", width: size, height: size, borderRadius: "50%", background: NAVY, flexShrink: 0 }}>
      <svg viewBox="0 0 200 200" width={size} height={size} style={{ display: "block" }} aria-hidden="true">
        <circle cx="100" cy="100" r="52" fill="none" stroke={COLORS.amber} strokeWidth="11" />
        <circle cx="100" cy="100" r="28" fill="none" stroke={COLORS.amber} strokeWidth="9" />
      </svg>
    </span>
  );
}

// Le titre d'une section (réglage avant la partie, feuille Réglages) : un triangle vert fluo (celui de l'app, tourné vers la droite, comme les flèches-triangles de la Gestion) puis le titre en majuscules blanches, surligné d'une bande vert fluo discrète (la couleur de l'app à 14 %) sur toute la largeur.
export function SectionTitle({ children, margin }) {
  return (
    <div data-checkers-section style={{ display: "flex", alignItems: "center", gap: "6px", boxSizing: "border-box", padding: "4px 10px 4px 6px", borderRadius: "6px", background: "rgba(57, 255, 102, 0.14)", fontSize: "11.5px", fontWeight: 700, color: COLORS.ink, letterSpacing: "0.04em", textTransform: "uppercase", margin }}>
      <span aria-hidden="true" data-checkers-triangle style={{ display: "flex", transform: "scaleX(-1)" }}>
        <NavIcon name="back-triangle" size={14} color={COLORS.amber} />
      </span>
      {children}
    </div>
  );
}

// Un petit bouton rond du bas (44 px, anneau discret, icône grise ; verte quand le geste est en cours) avec son titre dessous.
// `mirror` : l'icône est retournée (la flèche ronde de « Annuler » tourne à l'envers de la flèche de rechargement).
export function RoundButton({ icon, label, title, onClick, disabled, active, mirror, hidden, dataKey, size = 44, labelColor, labelSize = 11 }) {
  return (
    <div style={{ flex: "1 1 0", minWidth: 0, maxWidth: `${Math.max(70, size + 2)}px`, display: "flex", flexDirection: "column", alignItems: "center", gap: "5px", visibility: hidden ? "hidden" : "visible" }}>
      <button
        type="button"
        aria-label={title || label}
        title={title || label}
        onClick={onClick}
        disabled={disabled || hidden}
        data-checkers-button={dataKey}
        style={{
          width: `${size}px`,
          height: `${size}px`,
          borderRadius: "50%",
          border: "none",
          padding: 0,
          background: NAVY,
          boxShadow: active ? `0 0 0 2px ${COLORS.amber}` : `0 0 0 1px ${COLORS.paperAlt}`,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          cursor: disabled ? "default" : "pointer",
          opacity: disabled ? 0.35 : 1,
          flexShrink: 0,
        }}
      >
        <span style={{ display: "flex", transform: mirror ? "scaleX(-1)" : "none" }}>
          <NavIcon name={icon} size={Math.round(size * 0.48)} color={active ? COLORS.amber : COLORS.inkSoft} />
        </span>
      </button>
      <span style={{ fontSize: `${labelSize}px`, lineHeight: 1.15, textAlign: "center", color: labelColor || (disabled ? "rgba(135,146,166,0.5)" : active ? COLORS.amber : COLORS.inkSoft), fontWeight: 600 }}>{label}</span>
    </div>
  );
}

// Un interrupteur (même dessin que les réglages de l'app). `locked` : il montre sa valeur mais ne se change plus (les règles d'une partie en ligne commencée).
export function Switch({ on, onClick, label, locked }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      aria-disabled={locked || undefined}
      onClick={locked ? undefined : onClick}
      style={{ width: "42px", height: "24px", borderRadius: "999px", border: "none", background: on ? COLORS.amber : COLORS.paperAlt, position: "relative", cursor: locked ? "default" : "pointer", opacity: locked ? 0.4 : 1, padding: 0, flexShrink: 0 }}
    >
      <span style={{ position: "absolute", top: "3px", left: on ? "21px" : "3px", width: "18px", height: "18px", borderRadius: "50%", background: "#fff", transition: "left 0.15s" }} />
    </button>
  );
}

// Le titre du jeu (le nom réglé depuis la Gestion, Fonctionnalités → BibaPlay, sinon « The Checkers Game »), le même sur tous les écrans du jeu.
export function GameTitle() {
  const gameTitle = usePlayGameName("checkers");
  return (
    <div style={{ display: "flex", alignItems: "center", gap: "10px", margin: "0 0 22px 0" }}>
      <span style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "46px", height: "46px", borderRadius: "50%", background: COLORS.paperAlt, flexShrink: 0 }}>
        <CheckersDisc size={28} />
      </span>
      <h1 style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "26px", margin: 0 }}>{gameTitle}</h1>
    </div>
  );
}
