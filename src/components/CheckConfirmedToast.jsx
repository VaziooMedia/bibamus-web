// ============================================================
// Petite popup de confirmation, encadrée en rose, en haut de l'écran : un check (« Check confirmé », parcours depuis l'accueil, salon,
// BibaSolo) ou la note d'une marque (« Note confirmée » / « Note retirée » : `title` ; `icon` : le check par défaut, une croix pour « Note retirée » ; `detail` : une ligne en plus sous le nom, par exemple « Avis confirmé » après le check d'un lieu). Un check (« Check confirmé », avec ou sans `detail`) RESTE affiché jusqu'à un appui dessus (demandé par Mehdi le 2026-12-26 : « trop vite passé ») ; une note (« Note confirmée » / « Note retirée ») disparaît toute seule après 3 secondes (`durationMs` ; 2,5 s jusqu'au 2026-12-26), et dans les deux cas un tap la ferme tout de suite.
// ============================================================
import React, { useEffect, useRef } from "react";
import { COLORS } from "../constants.js";
import { NavIcon } from "./icons.jsx";

// durationMs (facultatif) : null = reste jusqu'à un appui ; un nombre = disparaît seule après ce délai. Non donné : « Check confirmé » reste jusqu'à
// un appui, une note (« Note confirmée » / « Note retirée ») disparaît après 3 secondes.
const CHECK_TITLE = "Check confirmé";
const NOTE_DURATION_MS = 3000;
export function CheckConfirmedToast({ name, title = CHECK_TITLE, detail = null, icon = "check", onDone, durationMs }) {
  const autoCloseMs = durationMs !== undefined ? durationMs : title === CHECK_TITLE ? null : NOTE_DURATION_MS;
  // onDone est relu à chaque rendu sans relancer le minuteur : App se redessine souvent, et le minuteur
  // ne doit pas repartir de zéro à chaque fois (la popup ne disparaîtrait jamais).
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  useEffect(() => {
    if (autoCloseMs == null) return undefined;
    const timer = setTimeout(() => doneRef.current && doneRef.current(), autoCloseMs);
    return () => clearTimeout(timer);
  }, [autoCloseMs]);

  return (
    <div
      role="status"
      onClick={() => onDone && onDone()}
      style={{
        position: "fixed",
        top: "calc(16px + env(safe-area-inset-top, 0px))",
        left: "50%",
        transform: "translateX(-50%)",
        zIndex: 300,
        display: "flex",
        alignItems: "center",
        gap: "12px",
        background: COLORS.surface,
        border: `2px solid ${COLORS.pinkFluo}`,
        borderRadius: "14px",
        padding: "10px 18px 10px 12px",
        boxShadow: "0 8px 24px rgba(0,0,0,0.45)",
        maxWidth: "calc(100vw - 32px)",
        boxSizing: "border-box",
        cursor: "pointer",
      }}
    >
      <span style={{ width: "28px", height: "28px", borderRadius: "50%", background: COLORS.pinkFluo, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
        <NavIcon name={icon} size={16} color="#000" />
      </span>
      <span style={{ minWidth: 0 }}>
        <span style={{ display: "block", fontWeight: 800, fontSize: "14px", color: COLORS.ink }}>{title}</span>
        {name && <span style={{ display: "block", fontSize: "12.5px", color: COLORS.inkSoft, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{name}</span>}
        {detail && <span style={{ display: "block", fontSize: "12.5px", color: COLORS.inkSoft }}>{detail}</span>}
      </span>
    </div>
  );
}
