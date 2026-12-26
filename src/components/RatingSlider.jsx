import React, { useState, useEffect } from "react";
import { COLORS } from "../constants.js";
import { StarsDisplay } from "./StarsDisplay.jsx";

// Barre de notation horizontale, réglable au quart d'étoile (0,25 à 5) — la valeur choisie se
// reflète immédiatement au-dessus, sous forme d'étoiles vert fluo. Le déplacement ne fait que
// mettre à jour l'affichage local ; c'est un bouton "Valider" séparé, dans le composant parent,
// qui déclenche l'enregistrement réel — jamais automatiquement au relâchement.
// Le curseur est une étoile vert fluo (la même que celles de l'affichage ci-dessus, cernée de la couleur du fond), et non plus un point : on note en étoiles (demandé par Mehdi le 2026-12-26).
// Le style du curseur ne vise que cette barre (classe `rating-slider`), pas les autres curseurs de l'app (rayon de BibaCal, recadrage de photo...).
const THUMB_PX = 30;
const STAR_PATH = "M12 2.5l2.95 6.28 6.93.74-5.16 4.73 1.4 6.85L12 17.77l-6.12 3.33 1.4-6.85L2.12 9.52l6.93-.74z";
const starThumbUrl = `url("data:image/svg+xml;utf8,${encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'><path d='${STAR_PATH}' fill='${COLORS.paper}' stroke='${COLORS.paper}' stroke-width='3.4' stroke-linejoin='round'/><path d='${STAR_PATH}' fill='${COLORS.amber}' stroke='${COLORS.amber}' stroke-width='0.8' stroke-linejoin='round'/></svg>`
)}")`;

export function RatingSlider({ value, onLocalChange }) {
  const [localValue, setLocalValue] = useState(value || 0.25);

  useEffect(() => {
    setLocalValue(value || 0.25);
  }, [value]);

  useEffect(() => {
    onLocalChange(localValue);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [localValue]);

  const percent = ((localValue - 0.25) / (5 - 0.25)) * 100;
  // Le curseur ne va pas jusqu'aux bords de la barre (sa moitié reste dedans) : le trait vert se termine donc au centre de l'étoile, et non à « percent % » de la largeur.
  const fillEnd = `calc(${percent}% + ${((0.5 - percent / 100) * THUMB_PX).toFixed(2)}px)`;

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "10px" }}>
        <StarsDisplay value={localValue} size={24} />
        <span style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "20px", color: COLORS.amber }}>
          {localValue > 0 ? String(localValue).replace(".", ",") : "—"}
        </span>
      </div>
      <input
        type="range"
        className="rating-slider"
        aria-label="Note en étoiles"
        min="0.25"
        max="5"
        step="0.25"
        value={localValue}
        onInput={(e) => {
          const v = parseFloat(e.target.value);
          if (!isNaN(v)) setLocalValue(v);
        }}
        style={{
          width: "100%",
          height: "8px",
          borderRadius: "999px",
          appearance: "none",
          background: `linear-gradient(to right, ${COLORS.amber} ${fillEnd}, ${COLORS.paperAlt} ${fillEnd})`,
          outline: "none",
          cursor: "pointer",
        }}
      />
      <style>{`
        input.rating-slider::-webkit-slider-thumb {
          -webkit-appearance: none;
          width: ${THUMB_PX}px;
          height: ${THUMB_PX}px;
          border: none;
          border-radius: 0;
          background: ${starThumbUrl} center / contain no-repeat;
          box-shadow: none;
          cursor: pointer;
        }
        input.rating-slider::-moz-range-thumb {
          width: ${THUMB_PX}px;
          height: ${THUMB_PX}px;
          border: none;
          border-radius: 0;
          background: ${starThumbUrl} center / contain no-repeat;
          box-shadow: none;
          cursor: pointer;
        }
      `}</style>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: "10.5px", color: COLORS.inkSoft, marginTop: "4px" }}>
        <span>0,25</span>
        <span>5</span>
      </div>
    </div>
  );
}
