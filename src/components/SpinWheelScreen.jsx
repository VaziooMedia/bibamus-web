// ============================================================
// La roue de BibaPlay : une flèche (ou une bouteille, au choix) qui tourne dans une roue puis s'arrête sur une personne
// autour du téléphone posé à plat. On touche la roue pour la lancer. L'angle d'arrêt est tiré au hasard (voir spinner.js),
// puis le pointeur tourne plusieurs tours, ralentit et s'arrête sur cet angle.
// ============================================================
import React, { useRef, useState, useEffect } from "react";
import { COLORS } from "../constants.js";
import { NavIcon } from "./icons.jsx";
import { PageHeader, PageFooterNav } from "./ui.jsx";
import { LOGO_BOTTLE } from "./BibamusLogo.jsx";
import { POINTERS, getPointer, setPointer, spinPlan } from "../spinner.js";

const NAVY = "#0D1B2A";
const NAVY_LIGHT = "#16304A";

// Les deux pointeurs, dessinés sur un carré de 200 centré en (100, 100), le bout qui désigne en haut :
// la flèche (pointe en haut) et la bouteille du logo (le goulot en haut). Les deux font environ 140 de long.
const ARROW = "M 100 24 L 121 58 L 105 58 L 105 144 Q 105 149 100 149 Q 95 149 95 144 L 95 58 L 79 58 Z";

export function PointerArt({ id }) {
  if (id === "bouteille") {
    return (
      <g transform="translate(100 100) scale(0.42) translate(-368 -288)" fillRule="evenodd">
        <path d={LOGO_BOTTLE} fill={COLORS.amber} stroke={COLORS.amber} strokeWidth="9" strokeLinejoin="round" />
      </g>
    );
  }
  return (
    <g>
      <path d={ARROW} fill={COLORS.amber} stroke={COLORS.amber} strokeWidth="4" strokeLinejoin="round" />
      <circle cx="100" cy="100" r="6" fill={NAVY} stroke={COLORS.amber} strokeWidth="2.5" />
    </g>
  );
}

// Le décor de la roue : les deux anneaux et 24 petits traits régulièrement espacés (sans repère : la roue n'a pas de haut).
function WheelRings() {
  const ticks = Array.from({ length: 24 }, (_, i) => i * 15);
  return (
    <svg viewBox="0 0 200 200" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", display: "block" }} aria-hidden="true">
      <circle cx="100" cy="100" r="98" fill="none" stroke={COLORS.amber} strokeWidth="4" />
      <circle cx="100" cy="100" r="88" fill="none" stroke={COLORS.amber} strokeOpacity="0.3" strokeWidth="1.5" />
      {ticks.map((a) => (
        <line key={a} x1="100" y1="10" x2="100" y2="17" stroke={COLORS.amber} strokeOpacity="0.45" strokeWidth="2.2" strokeLinecap="round" transform={`rotate(${a} 100 100)`} />
      ))}
    </svg>
  );
}

// La roue à plat (sans mouvement), pour les petites vignettes : la liste de BibaPlay et le titre de l'écran.
export function SpinWheelDisc({ size = 24, pointer = "fleche" }) {
  return (
    <span style={{ display: "block", width: size, height: size, borderRadius: "50%", background: NAVY, flexShrink: 0 }}>
      <svg viewBox="0 0 200 200" width={size} height={size} style={{ display: "block" }} aria-hidden="true">
        <circle cx="100" cy="100" r="98" fill="none" stroke={COLORS.amber} strokeWidth="6" />
        <g transform="rotate(35 100 100)">
          <PointerArt id={pointer} />
        </g>
      </svg>
    </span>
  );
}

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function SpinWheelScreen({ onBack }) {
  const rotRef = useRef(0); // angle actuel du pointeur, en degrés ; il grandit à chaque lancer
  const spinRef = useRef(null);
  const timerRef = useRef(null);
  const busyRef = useRef(false);
  const [pointer, setPointerState] = useState(getPointer);
  const [phase, setPhase] = useState("idle"); // idle | spinning | landed
  const [stopAt, setStopAt] = useState(null); // l'angle d'arrêt du dernier lancer (en degrés, entre 0 et 360)

  useEffect(() => () => clearTimeout(timerRef.current), []);

  const land = (target) => {
    busyRef.current = false;
    setStopAt(target);
    setPhase("landed");
  };

  const spin = () => {
    if (busyRef.current) return;
    busyRef.current = true;
    const plan = spinPlan(rotRef.current);
    rotRef.current = plan.to;
    setPhase("spinning");
    const el = spinRef.current;
    if (reducedMotion() || !el) {
      if (el) {
        el.style.transition = "none";
        el.style.transform = `rotate(${plan.to}deg)`;
      }
      timerRef.current = setTimeout(() => land(plan.target), 250);
      return;
    }
    el.style.transition = `transform ${plan.duration}ms cubic-bezier(0.12, 0.62, 0.12, 1)`;
    el.style.transform = `rotate(${plan.to}deg)`;
    timerRef.current = setTimeout(() => land(plan.target), plan.duration + 30);
  };

  const choose = (id) => {
    setPointer(id);
    setPointerState(id);
  };

  return (
    <div style={{ padding: "8px 20px 28px", display: "flex", flexDirection: "column", flex: 1 }}>
      <PageHeader onBack={onBack} />
      <div style={{ display: "flex", alignItems: "center", gap: "10px", margin: "0 0 8px 0" }}>
        <span style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "46px", height: "46px", borderRadius: "50%", background: COLORS.paperAlt, flexShrink: 0 }}>
          <SpinWheelDisc size={28} pointer={pointer} />
        </span>
        <h1 style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "26px", margin: 0 }}>Désigner quelqu'un</h1>
      </div>

      <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: "380px", gap: "26px" }}>
        <div
          role="button"
          tabIndex={0}
          onClick={spin}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              spin();
            }
          }}
          aria-label="Faire tourner la roue"
          data-wheel
          data-phase={phase}
          data-stop={stopAt === null ? "" : stopAt.toFixed(3)}
          style={{
            position: "relative",
            width: "100%",
            maxWidth: "280px",
            aspectRatio: "1 / 1",
            borderRadius: "50%",
            background: `radial-gradient(circle at 50% 42%, ${NAVY_LIGHT} 0%, ${NAVY} 72%)`,
            cursor: phase === "spinning" ? "default" : "pointer",
            WebkitTapHighlightColor: "transparent",
            touchAction: "manipulation",
          }}
        >
          <WheelRings />
          <div ref={spinRef} data-wheel-pointer={pointer} style={{ position: "absolute", inset: 0, transform: "rotate(0deg)", willChange: "transform" }}>
            <svg viewBox="0 0 200 200" style={{ width: "100%", height: "100%", display: "block" }} aria-hidden="true">
              <PointerArt id={pointer} />
            </svg>
          </div>
        </div>

        <div style={{ display: "flex", justifyContent: "center", gap: "28px" }}>
          {POINTERS.map((o) => {
            const selected = pointer === o.id;
            return (
              <button
                key={o.id}
                type="button"
                data-pointer-choice={o.id}
                aria-label={o.label}
                aria-pressed={selected}
                onClick={() => choose(o.id)}
                style={{ background: "none", border: "none", padding: 0, cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", gap: "6px" }}
              >
                <span
                  style={{
                    display: "block",
                    width: "52px",
                    height: "52px",
                    borderRadius: "50%",
                    background: NAVY,
                    boxShadow: selected ? `0 0 0 2px ${COLORS.amber}` : `0 0 0 1px ${COLORS.paperAlt}`,
                  }}
                >
                  <svg viewBox="0 0 200 200" width="52" height="52" style={{ display: "block" }} aria-hidden="true">
                    <PointerArt id={o.id} />
                  </svg>
                </span>
                <span style={{ height: "16px", display: "flex", alignItems: "center" }}>{selected && <NavIcon name="check" size={16} color={COLORS.amber} />}</span>
              </button>
            );
          })}
        </div>
      </div>

      <PageFooterNav onBack={onBack} />
    </div>
  );
}
