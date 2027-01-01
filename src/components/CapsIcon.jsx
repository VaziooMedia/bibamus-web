// L'argent de BarLife : les « Caps » (nom et symbole choisis par Mehdi, 2027-01-01), à ne pas confondre avec les Fizz (portefeuille de BibaPlay, components/WalletScreen.jsx).
// Le nom ne se traduit pas. Règle : un montant porte toujours le symbole (prix, solde) ou le mot « Caps » (phrases) ; seule exception, le petit prix sous les « + » d'une pièce.
import React, { useId } from "react";

const RIM = "M12.00 0.55L12.43 0.59L12.85 0.71L13.25 0.90L13.63 1.16L13.99 1.50L14.29 1.96L14.77 1.67L15.23 1.53L15.69 1.46L16.14 1.46L16.57 1.53L16.97 1.68L17.34 1.90L17.66 2.19L17.94 2.54L18.17 2.94L18.35 3.40L18.42 3.95L18.97 3.90L19.46 3.97L19.90 4.10L20.30 4.30L20.65 4.55L20.95 4.86L21.19 5.22L21.36 5.62L21.46 6.06L21.49 6.52L21.45 7.00L21.28 7.53L21.80 7.73L22.20 8.00L22.54 8.31L22.82 8.66L23.03 9.04L23.16 9.45L23.22 9.88L23.20 10.31L23.10 10.75L22.93 11.18L22.68 11.60L22.30 12.00L22.68 12.40L22.93 12.82L23.10 13.25L23.20 13.69L23.22 14.12L23.16 14.55L23.03 14.96L22.82 15.34L22.54 15.69L22.20 16.00L21.80 16.27L21.28 16.47L21.45 17.00L21.49 17.48L21.46 17.94L21.36 18.38L21.19 18.78L20.95 19.14L20.65 19.45L20.30 19.70L19.90 19.90L19.46 20.03L18.97 20.10L18.42 20.05L18.35 20.60L18.17 21.06L17.94 21.46L17.66 21.81L17.34 22.10L16.97 22.32L16.57 22.47L16.14 22.54L15.69 22.54L15.23 22.47L14.77 22.33L14.29 22.04L13.99 22.50L13.63 22.84L13.25 23.10L12.85 23.29L12.43 23.41L12.00 23.45L11.57 23.41L11.15 23.29L10.75 23.10L10.37 22.84L10.01 22.50L9.71 22.04L9.23 22.33L8.77 22.47L8.31 22.54L7.86 22.54L7.43 22.47L7.03 22.32L6.66 22.10L6.34 21.81L6.06 21.46L5.83 21.06L5.65 20.60L5.58 20.05L5.03 20.10L4.54 20.03L4.10 19.90L3.70 19.70L3.35 19.45L3.05 19.14L2.81 18.78L2.64 18.38L2.54 17.94L2.51 17.48L2.55 17.00L2.72 16.47L2.20 16.27L1.80 16.00L1.46 15.69L1.18 15.34L0.97 14.96L0.84 14.55L0.78 14.12L0.80 13.69L0.90 13.25L1.07 12.82L1.32 12.40L1.70 12.00L1.32 11.60L1.07 11.18L0.90 10.75L0.80 10.31L0.78 9.88L0.84 9.45L0.97 9.04L1.18 8.66L1.46 8.31L1.80 8.00L2.20 7.73L2.72 7.53L2.55 7.00L2.51 6.52L2.54 6.06L2.64 5.62L2.81 5.22L3.05 4.86L3.35 4.55L3.70 4.30L4.10 4.10L4.54 3.97L5.03 3.90L5.58 3.95L5.65 3.40L5.83 2.94L6.06 2.54L6.34 2.19L6.66 1.90L7.03 1.68L7.43 1.53L7.86 1.46L8.31 1.46L8.77 1.53L9.23 1.67L9.71 1.96L10.01 1.50L10.37 1.16L10.75 0.90L11.15 0.71L11.57 0.59z";
// La capsule prend la couleur du texte ; le C est découpé, donc il va sur tous les fonds.
export function CapsIcon({ size = 18, color = "currentColor" }) {
  const id = useId();
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" role="img" aria-label="Caps" style={{ flexShrink: 0, display: "block" }}>
      <mask id={id}>
        <rect width="24" height="24" fill="#fff" />
        <path d="M15.3 9a4.6 4.6 0 1 0 0 6" fill="none" stroke="#000" strokeWidth="2.7" strokeLinecap="round" />
      </mask>
      <path d={RIM} fill={color} mask={`url(#${id})`} />
    </svg>
  );
}
export function Caps({ n, size = 16, sign = "" }) {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: `${Math.round(size * 0.28)}px`, whiteSpace: "nowrap", verticalAlign: "bottom" }}>
      {sign}
      <CapsIcon size={size} />
      {Math.floor(n).toLocaleString("fr-BE")}
    </span>
  );
}
