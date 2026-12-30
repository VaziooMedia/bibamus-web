// ============================================================
// The Lucky Spin (BibaPlay ; d'abord « Désigner quelqu'un », puis « The Spin ») : la roue. Une flèche (ou une bouteille, au choix) qui tourne dans une roue puis s'arrête sur une personne
// autour du téléphone posé à plat. On touche la roue pour la lancer. L'angle d'arrêt est tiré au hasard (voir spinner.js),
// puis le pointeur tourne plusieurs tours, ralentit et s'arrête sur cet angle.
// ============================================================
import React, { useRef, useState, useEffect } from "react";
import { COLORS } from "../constants.js";
import { NavIcon } from "./icons.jsx";
import { PageHeader, PageFooterNav } from "./ui.jsx";
import { LOGO_BOTTLE } from "./BibamusLogo.jsx";
import { POINTERS, MAX_PLAYERS, getPointer, setPointer, spinPlan, sectorCenter, nextPlayers, prevPlayers } from "../spinner.js";
import { usePlayGameName } from "../data/playGames.js";
import { useResultHistory, HistoryToggle, HistorySheet } from "./ResultHistory.jsx";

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

// Le point à l'angle `deg` (en degrés, 0 = en haut, dans le sens des aiguilles d'une montre) et à la distance `r` du centre, sur le carré de 200.
const pt = (deg, r) => `${(100 + r * Math.sin((deg * Math.PI) / 180)).toFixed(3)} ${(100 - r * Math.cos((deg * Math.PI) / 180)).toFixed(3)}`;

// Le décor de la roue : l'anneau vert fluo et, quand on a choisi un nombre de joueurs, un trait fin par séparation entre deux portions égales ;
// la portion désignée (`winner`) s'éclaire à l'arrêt. Une portion est centrée sur le bas, les autres suivent (voir spinner.js).
function WheelRings({ players, winner }) {
  const s = players >= 2 ? 360 / players : 0;
  const wedge = (k) => {
    const c = sectorCenter(k, players);
    return `M 100 100 L ${pt(c - s / 2, 96)} A 96 96 0 0 1 ${pt(c + s / 2, 96)} Z`;
  };
  return (
    <svg viewBox="0 0 200 200" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", display: "block" }} aria-hidden="true">
      {players >= 2 && winner !== null && <path d={wedge(winner)} fill={COLORS.amber} fillOpacity="0.2" data-winner-wedge={winner} style={{ animation: "wheelWedgeIn .35s ease-out both" }} />}
      <circle cx="100" cy="100" r="98" fill="none" stroke={COLORS.amber} strokeWidth="4" />
      {players >= 2 &&
        Array.from({ length: players }, (_, k) => {
          const a = sectorCenter(k, players) + s / 2;
          return <path key={k} d={`M 100 100 L ${pt(a, 98)}`} stroke={COLORS.amber} strokeOpacity="0.6" strokeWidth="0.8" strokeLinecap="round" data-sector-line={((a % 360) + 360) % 360} />;
        })}
    </svg>
  );
}

// Les petits boutons ronds du nombre de joueurs.
const roundBtn = (disabled) => ({
  width: "40px",
  height: "40px",
  borderRadius: "50%",
  background: COLORS.surface,
  border: `1px solid ${COLORS.paperAlt}`,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: 0,
  cursor: disabled ? "default" : "pointer",
  opacity: disabled ? 0.35 : 1,
});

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
  const gameTitle = usePlayGameName("spin"); // le nom réglé depuis la Gestion (Fonctionnalités → BibaPlay), sinon « The Lucky Spin »
  const rotRef = useRef(0); // angle actuel du pointeur, en degrés ; il grandit à chaque lancer
  const spinRef = useRef(null);
  const timerRef = useRef(null);
  const busyRef = useRef(false);
  const [pointer, setPointerState] = useState(getPointer);
  const [phase, setPhase] = useState("idle"); // idle | spinning | landed
  const [stopAt, setStopAt] = useState(null); // l'angle d'arrêt du dernier lancer (en degrés, entre 0 et 360)
  const [players, setPlayers] = useState(0); // 0 = pas de division ; sinon le nombre de portions égales (2 à 12), une par joueur
  const [winner, setWinner] = useState(null); // la portion désignée au dernier lancer (null : aucune, ou plus à jour)
  const hist = useResultHistory("spin", "ce jeu"); // les derniers tirages, gardés sur l'appareil

  useEffect(() => () => clearTimeout(timerRef.current), []);

  const land = (target, sector) => {
    busyRef.current = false;
    setStopAt(target);
    setWinner(sector);
    setPhase("landed");
    if (sector !== null) hist.add(`Joueur ${sector + 1} sur ${players}`); // avec des portions, le tirage entre dans l'historique : « Joueur 3 sur 8 » (1 = celui qui tient le téléphone, puis dans le sens des aiguilles d'une montre) ; sans portions, personne n'est désigné : rien à garder
  };

  const spin = () => {
    if (busyRef.current || hist.open) return; // pas de lancer en cours, ni tant que l'historique recouvre la roue
    busyRef.current = true;
    const plan = spinPlan(rotRef.current, players);
    rotRef.current = plan.to;
    setWinner(null);
    setPhase("spinning");
    const el = spinRef.current;
    if (reducedMotion() || !el) {
      if (el) {
        el.style.transition = "none";
        el.style.transform = `rotate(${plan.to}deg)`;
      }
      timerRef.current = setTimeout(() => land(plan.target, plan.sector), 250);
      return;
    }
    el.style.transition = `transform ${plan.duration}ms cubic-bezier(0.12, 0.62, 0.12, 1)`;
    el.style.transform = `rotate(${plan.to}deg)`;
    timerRef.current = setTimeout(() => land(plan.target, plan.sector), plan.duration + 30);
  };

  // Changer le nombre de joueurs (pas pendant que la roue tourne) : la division change, la portion désignée d'avant s'efface.
  const setCount = (n) => {
    if (busyRef.current || n === players) return;
    setPlayers(n);
    setWinner(null);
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
        <h1 style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "26px", margin: 0 }}>{gameTitle}</h1>
      </div>

      <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", minHeight: "380px" }}>
        <div data-play-area style={{ position: "relative", flex: 1, width: "100%", display: "flex", alignItems: "center", justifyContent: "center", padding: "10px 0" }}>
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
            data-players={players}
            data-winner={winner === null ? "" : winner}
            style={{
              position: "relative",
              width: "100%",
              maxWidth: "400px",
              aspectRatio: "1 / 1",
              borderRadius: "50%",
              background: `radial-gradient(circle at 50% 42%, ${NAVY_LIGHT} 0%, ${NAVY} 72%)`,
              cursor: phase === "spinning" ? "default" : "pointer",
              WebkitTapHighlightColor: "transparent",
              touchAction: "manipulation",
              visibility: hist.open ? "hidden" : "visible",
            }}
          >
            <WheelRings players={players} winner={winner} />
            <div ref={spinRef} data-wheel-pointer={pointer} style={{ position: "absolute", inset: 0, transform: "rotate(0deg)", willChange: "transform" }}>
              <svg viewBox="0 0 200 200" style={{ width: "100%", height: "100%", display: "block" }} aria-hidden="true">
                <PointerArt id={pointer} />
              </svg>
            </div>
          </div>
          {hist.open && <HistorySheet history={hist.history} onClear={hist.clear} bottom={76} />}
          {/* L'icône horloge : posée sur le bas de la zone de la roue, tout à droite (la rangée du bas porte déjà le nombre de joueurs et les deux pointeurs) ; la roue et la rangée ne changent pas. */}
          <div data-history-row style={{ position: "absolute", left: 0, right: 0, bottom: 0, margin: "0 auto", width: "100%", maxWidth: "400px", display: "flex", justifyContent: "flex-end", alignItems: "center", zIndex: 3, pointerEvents: "none" }}>
            <span style={{ display: "flex", pointerEvents: "auto" }}>
              <HistoryToggle open={hist.open} onClick={hist.toggle} />
            </span>
          </div>
        </div>

        <div data-controls-row style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", width: "100%", maxWidth: "400px", marginTop: "28px" }}>
          <div data-players-stepper style={{ display: "flex", alignItems: "center", gap: "10px", height: "52px" }}>
            <button type="button" data-players-dec aria-label="Moins de joueurs" disabled={players === 0 || phase === "spinning"} onClick={() => setCount(prevPlayers(players))} style={roundBtn(players === 0 || phase === "spinning")}>
              <NavIcon name="minus" size={18} color={COLORS.amber} />
            </button>
            <span data-players-value aria-live="polite" style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "24px", color: players ? COLORS.amber : COLORS.inkSoft, minWidth: "32px", textAlign: "center" }}>
              {players || "–"}
            </span>
            <button type="button" data-players-inc aria-label="Plus de joueurs" disabled={players === MAX_PLAYERS || phase === "spinning"} onClick={() => setCount(nextPlayers(players))} style={roundBtn(players === MAX_PLAYERS || phase === "spinning")}>
              <NavIcon name="plus" size={18} color={COLORS.amber} />
            </button>
          </div>

          <div style={{ display: "flex", gap: "20px" }}>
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
      </div>
      <style>{`@keyframes wheelWedgeIn { from { opacity: 0; } to { opacity: 1; } }`}</style>

      <PageFooterNav onBack={onBack} />
    </div>
  );
}
