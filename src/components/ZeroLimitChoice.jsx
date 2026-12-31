// Les deux limites de BibaZERO, au choix : « ≤ 0,5 % » (sans alcool au sens courant) ou « 0,0 % strict » (Pause alcool de BibaCare, BibaZERO activé à la main).
import React from "react";
import { COLORS } from "../constants.js";

export function ZeroLimitChoice({ strict, onChange, style }) {
  return (
    <div role="radiogroup" aria-label="Limite d'alcool" style={{ display: "flex", gap: "8px", ...style }}>
      {[false, true].map((v) => (
        <button key={String(v)} type="button" role="radio" aria-checked={strict === v} onClick={() => onChange(v)} style={{ background: strict === v ? COLORS.amber : "transparent", color: strict === v ? COLORS.paper : COLORS.ink, border: `2px solid ${strict === v ? COLORS.amber : COLORS.paperAlt}`, borderRadius: "999px", padding: "7px 14px", fontFamily: "'Urbanist', sans-serif", fontSize: "15px", fontWeight: 800, whiteSpace: "nowrap", cursor: "pointer" }}>
          {v ? "0,0 % strict" : "≤ 0,5 %"}
        </button>
      ))}
    </div>
  );
}
