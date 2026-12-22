// ============================================================
// Le verre de la participation à un événement (BibaCal, 2026-12-22, décidé par Mehdi : « un verre qui se remplit » à la place de « Je participe / Je ne participe pas / Peut-être »).
// `level` : 0 = verre vide (contour gris), 1 = au quart (peut-être), 2 = à moitié (je compte y aller), 3 = plein (j'y serai) ; contour et liquide en vert fluo dès qu'il y a du liquide.
// ============================================================
import React, { useId } from "react";
import { COLORS } from "../constants.js";

const GLASS = "M5 3 H19 L17.2 20.2 Q17.1 21 16.3 21 H7.7 Q6.9 21 6.8 20.2 Z";
// Hauteur du niveau du liquide (y du haut du liquide) : le verre va de y = 3 (bord) à y = 21 (fond).
const LIQUID_TOP = { 1: 16.5, 2: 11.1, 3: 4.4 };

export function ParticipationGlass({ level = 0, size = 24, label }) {
  const id = `glass-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const color = level > 0 ? COLORS.amber : COLORS.inkSoft;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true} style={{ display: "block", flexShrink: 0 }}>
      <defs>
        <clipPath id={id}>
          <path d={GLASS} />
        </clipPath>
      </defs>
      {level > 0 && <rect x="0" y={LIQUID_TOP[level]} width="24" height="24" fill={color} fillOpacity="0.85" clipPath={`url(#${id})`} />}
      <path d={GLASS} fill="none" stroke={color} strokeWidth="1.7" strokeLinejoin="round" />
    </svg>
  );
}
