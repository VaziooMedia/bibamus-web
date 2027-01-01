// Un montant en Fizz : le jeton « F » et le nombre. Une seule monnaie dans tout Bibamus depuis le 2027-01-01 (avant, BarLife comptait en « Caps »).
// Règle : un montant porte toujours le jeton (prix, solde) ou le mot « Fizz » (phrases) ; seule exception, le petit prix sous les « + » d'une pièce.
import React, { useId } from "react";
import { thousands } from "../thousands.js";

// Le jeton prend la couleur du texte ; le F est découpé, donc il va sur tous les fonds (un bouton vert compris).
export function FizzIcon({ size = 18, color = "currentColor" }) {
  const id = useId();
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" role="img" aria-label="Fizz" style={{ flexShrink: 0, display: "block" }}>
      <mask id={id}>
        <rect width="24" height="24" fill="#fff" />
        <path d="M9.300 18V6.400h6.900M9.300 12h5.600" fill="none" stroke="#000" strokeWidth="2.700" strokeLinecap="round" strokeLinejoin="round" />
      </mask>
      <circle cx="12" cy="12" r="11.200" fill={color} mask={`url(#${id})`} />
    </svg>
  );
}
export function Fizz({ n, size = 16, sign = "", unit = "" }) {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: `${Math.round(size * 0.28)}px`, whiteSpace: "nowrap", verticalAlign: "bottom" }}>
      {sign}
      <FizzIcon size={size} />
      {thousands(Math.floor(n))}{unit}
    </span>
  );
}
