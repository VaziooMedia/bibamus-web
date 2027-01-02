// Le curseur du rayon de BibaCal (écran BibaCal et Paramètres > Fonctionnalités > BibaCal > Rayon par défaut), dans le style de la barre de notation (RatingSlider) :
// trait vert fluo jusqu'à la valeur, rond vert fluo, valeur en vert fluo à droite du titre. La valeur s'affiche tout de suite pendant qu'on glisse ;
// `onCommit` n'est appelé qu'une fraction de seconde après le dernier mouvement (pas une lecture ou un enregistrement à chaque cran).
// `range` : { min, max, step } (BibaCal : CAL_RADIUS, de 5 à 100 km ; BibaMeet : de 10 à 50 km). `title` : le titre à gauche (chaque écran a le sien). Le cadre autour (traits, marges) est celui de l'écran qui l'utilise.
import React, { useState, useEffect } from "react";
import { COLORS } from "../constants.js";
import { CAL_RADIUS } from "../data/bibaCal.js";

export function RadiusRange({ value, onCommit, title, range = CAL_RADIUS }) {
  const [draft, setDraft] = useState(value);
  useEffect(() => {
    setDraft(value);
  }, [value]);
  useEffect(() => {
    if (draft === value) return undefined;
    const timer = setTimeout(() => onCommit(draft), 400);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft]);
  const percent = ((draft - range.min) / (range.max - range.min)) * 100;
  return (
    <>
      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", marginBottom: "10px" }}>
        {title}
        <span data-cal-radius-value style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "18px", color: COLORS.amber }}>{`${draft} km`}</span>
      </div>
      <input
        type="range"
        className="bibacal-radius"
        aria-label="Rayon de recherche en kilomètres"
        aria-valuetext={`${draft} km`}
        min={range.min}
        max={range.max}
        step={range.step}
        value={draft}
        onChange={(e) => {
          const v = parseInt(e.target.value, 10);
          if (!isNaN(v)) setDraft(v);
        }}
        style={{
          width: "100%",
          height: "8px",
          borderRadius: "999px",
          appearance: "none",
          WebkitAppearance: "none",
          background: `linear-gradient(to right, ${COLORS.amber} ${percent}%, ${COLORS.paperAlt} ${percent}%)`,
          outline: "none",
          cursor: "pointer",
          margin: "6px 0",
        }}
      />
      <style>{`
        input.bibacal-radius::-webkit-slider-thumb {
          -webkit-appearance: none;
          width: 24px;
          height: 24px;
          border-radius: 50%;
          background: ${COLORS.amber};
          border: 3px solid ${COLORS.paper};
          box-shadow: 0 0 0 2px ${COLORS.amber};
          cursor: pointer;
        }
        input.bibacal-radius::-moz-range-thumb {
          width: 24px;
          height: 24px;
          border-radius: 50%;
          background: ${COLORS.amber};
          border: 3px solid ${COLORS.paper};
          box-shadow: 0 0 0 2px ${COLORS.amber};
          cursor: pointer;
        }
      `}</style>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: "10.5px", color: COLORS.inkSoft, marginTop: "2px" }}>
        <span>{`${range.min} km`}</span>
        <span>{`${range.max} km`}</span>
      </div>
    </>
  );
}
