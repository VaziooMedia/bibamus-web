// ============================================================
// BibaMeet : choisir la personne à signaler dans la conversation d'une rencontre (demandé par Mehdi le 2027-01-02, voir docs/BIBAMEET.md).
// Une feuille en bas de l'écran (la même forme que la fenêtre de signalement) : une ligne par autre personne (photo, prénom). Quand il n'y en a qu'une, on ne passe pas par ici.
// ============================================================
import React from "react";
import { COLORS } from "../constants.js";
import { Avatar } from "./BibaMeetParts.jsx";

// `people` : [{ userId, firstName, avatarUrl }]
export function BibaMeetReportPick({ people, onPick, onClose }) {
  return (
    <div data-meet-report-pick style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "flex-end", justifyContent: "center", zIndex: 110 }}>
      <div style={{ background: COLORS.surface, borderRadius: "20px 20px 0 0", padding: "24px 20px calc(28px + env(safe-area-inset-bottom, 0px)) 20px", width: "100%", maxWidth: "480px", maxHeight: "80vh", overflowY: "auto", boxSizing: "border-box" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
          <h2 style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "20px", color: COLORS.ink, margin: 0, display: "flex", alignItems: "center", gap: "10px" }}>
            <span style={{ width: "4px", height: "20px", background: COLORS.amber, borderRadius: "2px", display: "inline-block" }} />
            Qui signaler ?
          </h2>
          <button type="button" aria-label="Fermer" onClick={onClose} style={{ background: "none", border: "none", color: COLORS.inkSoft, fontSize: "20px", cursor: "pointer" }}>
            ✕
          </button>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
          {people.map((o) => (
            <button
              key={o.userId}
              type="button"
              data-meet-report-person={o.userId}
              onClick={() => onPick(o)}
              style={{ display: "flex", alignItems: "center", gap: "12px", padding: "10px 14px", borderRadius: "10px", border: `2px solid ${COLORS.paperAlt}`, background: "none", color: COLORS.ink, fontSize: "14.5px", fontWeight: 700, textAlign: "left", fontFamily: "inherit", cursor: "pointer" }}
            >
              <Avatar url={o.avatarUrl} size={36} />
              <span style={{ flex: 1, minWidth: 0, overflowWrap: "anywhere" }}>{o.firstName}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
