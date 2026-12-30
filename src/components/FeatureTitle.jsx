// ============================================================
// Le bandeau de titre d'une fonctionnalité (choisi par Mehdi pour BibaCare le 2026-12-30, puis étendu aux autres : « le design du titre de BibaCare est vraiment super, il faut adapter les autres »).
// Même bandeau partout (dégradé vert, icône dans un rond, titre) ; seul le dessin de droite change, un par fonctionnalité, et il reprend l'icône du rond en plus grand :
//   - "pulse"   : la ligne de pouls (BibaCare) ;
//   - "network" : les points reliés (BibaClub).
// `iconSize` : l'icône du rond (22 px d'habitude, 32 px pour les points reliés, plus fins : Mehdi, 2026-12-30).
// `small` : un titre long, un peu plus petit pour laisser sa place au dessin. `onClose` / `closeLabel` : une croix facultative à droite.
// ============================================================
import React from "react";
import { COLORS } from "../constants.js";
import { NavIcon } from "./icons.jsx";

const NODES = [
  [8, 40, 4],
  [32, 17, 5],
  [55, 43, 6],
  [78, 14, 5],
  [102, 38, 4],
];
const MOTIFS = {
  pulse: { strokeWidth: 1.6, draw: <path d="M-200 32H18l7-8 8 8h8l6 7 10-32 12 44 8-19h10l7-7 7 7H140" /> },
  calGrid: {
    strokeWidth: 1.8,
    draw: (
      <>
        {[0, 1, 2].flatMap((row) => [0, 1, 2, 3, 4].map((col) => <rect key={`${row}${col}`} x={7 + col * 20} y={5 + row * 18} width="14" height="13" rx="3.5" fill={row === 1 && col === 3 ? COLORS.amber : "none"} />))}
      </>
    ),
  },
  calLine: { strokeWidth: 1.8, draw: <path d="M-200 48H36a5 5 0 0 1-5-5V17a5 5 0 0 1 5-5h38a5 5 0 0 1 5 5v26a5 5 0 0 1-5 5H140M31 23h48M43 7v9M67 7v9M48 35l5 5 10-10" /> },
  network: {
    strokeWidth: 2,
    draw: (
      <>
        <path d="M8 40L32 17 55 43 78 14l24 24M32 17l46-3M8 40l47 3 47-5" />
        {NODES.map(([x, y, r]) => (
          <circle key={x} cx={x} cy={y} r={r} fill="#153a36" />
        ))}
      </>
    ),
  },
};

export function FeatureTitle({ icon, iconSize = 22, motif, small = false, children, onClose, closeLabel, action }) {
  const { strokeWidth, draw } = MOTIFS[motif];
  return (
    <div data-feature-title={motif} style={{ display: "flex", alignItems: "center", gap: "12px", margin: "4px 0 18px", padding: "16px", borderRadius: "14px", border: `2px solid ${COLORS.paperAlt}`, background: `linear-gradient(100deg, ${COLORS.surface} 35%, #14493a)`, overflow: "hidden" }}>
      <span style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "46px", height: "46px", borderRadius: "50%", background: COLORS.paperAlt, boxShadow: "0 0 0 4px rgba(57,255,102,0.12)", flexShrink: 0 }}>
        <NavIcon name={icon} size={iconSize} color={COLORS.amber} />
      </span>
      <h1 style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: small ? "clamp(18px, 5.6vw, 22px)" : "clamp(21px, 6.6vw, 26px)", margin: 0, whiteSpace: "nowrap" }}>{children}</h1>
      <svg aria-hidden="true" viewBox="0 0 110 60" preserveAspectRatio="xMaxYMid meet" style={{ flex: 1, minWidth: 0, height: "54px", margin: "-8px 0", opacity: 0.6 }} fill="none" stroke={COLORS.amber} strokeWidth={strokeWidth} strokeLinejoin="round" strokeLinecap={motif === "pulse" ? undefined : "round"}>
        {draw}
      </svg>
      {action}
      {onClose && (
        <button type="button" onClick={onClose} aria-label={closeLabel} style={{ background: "none", border: "none", padding: "8px", margin: "-8px", cursor: "pointer", display: "flex", flexShrink: 0 }}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={COLORS.ink} strokeWidth="2" strokeLinecap="round">
            <path d="M18 6L6 18M6 6l12 12" />
          </svg>
        </button>
      )}
    </div>
  );
}
