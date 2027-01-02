// La bulle d'un dessin de BarLife (demande de Mehdi, 2027-01-02, 00:20) : les infos de ce qu'on vient de toucher, juste à côté, au lieu de les lire sous le dessin.
// `target` : le sélecteur de la zone touchée dans le dessin (rien = pas de bulle). Au-dessus si la place suffit, sinon en dessous ; la pointe vise la zone. Toucher ailleurs ferme.
import { useLayoutEffect, useRef, useState } from "react";
import { COLORS } from "../constants.js";

const WIDTH = 244;
const EDGE = 10; // la bulle ne touche jamais le bord de l'écran
export function SceneBubble({ target, bubble, onClose, children }) {
  const box = useRef(null);
  const pop = useRef(null);
  const [at, setAt] = useState(null);
  useLayoutEffect(() => {
    if (!target) return setAt(null);
    const place = () => {
      const zone = box.current && box.current.querySelector(target);
      if (!zone || !pop.current) return;
      const frame = box.current.getBoundingClientRect();
      const z = (zone.querySelector("rect") || zone).getBoundingClientRect();
      const x = z.left + z.width / 2 - frame.left;
      const left = Math.max(EDGE, Math.min(frame.width - WIDTH - EDGE, x - WIDTH / 2));
      const high = pop.current.offsetHeight;
      const above = z.top - frame.top >= high + 14;
      const next = { left, top: above ? z.top - frame.top - high - 10 : z.bottom - frame.top + 10, tip: Math.max(18, Math.min(WIDTH - 18, x - left)), above };
      setAt((old) => (old && ["left", "top", "tip", "above"].every((k) => old[k] === next[k]) ? old : next));
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  });
  useLayoutEffect(() => {
    if (at && pop.current) pop.current.scrollIntoView({ block: "nearest", behavior: "smooth" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, at && at.top]);
  return (
    <div ref={box} onClick={(e) => target && !e.target.closest("[role=button], [data-scene-bubble]") && onClose()} style={{ position: "relative", margin: "0 -20px" }}>
      {children}
      {target && (
        <div ref={pop} data-scene-bubble role="dialog" aria-label="Infos" style={{ position: "absolute", zIndex: 5, left: at ? at.left : 0, top: at ? at.top : 0, visibility: at ? "visible" : "hidden", width: `${WIDTH}px`, boxSizing: "border-box", background: COLORS.surface, border: `2px solid ${COLORS.amber}`, borderRadius: "14px", padding: "12px", scrollMargin: "12px" }}>
          {at && <span aria-hidden="true" style={{ position: "absolute", left: `${at.tip - 9}px`, [at.above ? "bottom" : "top"]: "-9px", width: "14px", height: "14px", background: COLORS.surface, border: `2px solid ${COLORS.amber}`, borderWidth: at.above ? "0 2px 2px 0" : "2px 0 0 2px", transform: "rotate(45deg)" }} />}
          {bubble}
        </div>
      )}
    </div>
  );
}
// Le haut d'une bulle : le nom, les points de niveau, puis une ou deux lignes courtes.
export const BubbleHead = ({ name, side, lines }) => (
  <div style={{ marginBottom: "10px" }}>
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", fontWeight: 700, fontSize: "15.5px" }}>{name}{side}</div>
    {lines.filter(Boolean).map((l, i) => <div key={i} style={{ fontSize: "13px", lineHeight: 1.4, color: COLORS.inkSoft, marginTop: "3px" }}>{l}</div>)}
  </div>
);
