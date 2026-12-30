// ============================================================
// The Fortune Wheel (BibaPlay) : une roue à tranches, du style « Roue de la fortune ». Les roulettes (un thème, de 2 à 24 tranches avec leur texte) sont créées dans la
// plateforme de gestion (Fonctionnalités → BibaPlay → Roulettes, table `play_wheels`) ; ici la personne choisit une roulette dans la liste, puis touche la roue pour la lancer.
// La tranche gagnante est tirée au hasard avant l'animation (voir fortuneWheel.js), la roue tourne 6 secondes et s'arrête sous le pointeur ; le texte gagnant s'écrit sous la roue.
// Retour : depuis la roue on revient à la liste des roulettes, depuis la liste à la liste des jeux.
// ============================================================
import React, { useRef, useState, useEffect } from "react";
import { COLORS } from "../constants.js";
import { NavIcon } from "./icons.jsx";
import { PageHeader, PageFooterNav } from "./ui.jsx";
import { usePlayGameName } from "../data/playGames.js";
import { usePlayWheels } from "../data/playWheels.js";
import { fortunePlan, spinTickTimes, FORTUNE_EASING, slicePath, sliceTone, labelLayout, labelPlacement, HUB_R } from "../fortuneWheel.js";
import { playSpin, stopSpin, getFortuneSound, setFortuneSound } from "../fortuneSound.js";
import { getHistory, addResult, clearHistory, formatWhen } from "../fortuneHistory.js";
import { askConfirm } from "./ConfirmDialog.jsx";

const NAVY = "#0D1B2A";
const NAVY_LIGHT = "#16304A";

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Le point à l'angle `deg` (0 = en haut, sens des aiguilles d'une montre) et à la distance `r` du centre, sur le carré de 200.
const pt = (deg, r) => `${(100 + r * Math.sin((deg * Math.PI) / 180)).toFixed(3)} ${(100 - r * Math.cos((deg * Math.PI) / 180)).toFixed(3)}`;

// Le texte d'une tranche, posé dans le sens du rayon (voir labelLayout et labelPlacement dans fortuneWheel.js).
function SliceLabel({ text, k, n, bright, textScale }) {
  const { lines, fontSize } = labelLayout(text, n, textScale);
  const p = labelPlacement(k, n);
  const lh = 1.15;
  return (
    <text
      data-slice-label={k}
      transform={`rotate(${p.rotate.toFixed(3)} 100 100)`}
      fill={bright ? COLORS.amber : COLORS.ink}
      fontFamily="'Work Sans', sans-serif"
      fontWeight="700"
      fontSize={fontSize}
      textAnchor={p.anchor}
      style={{ userSelect: "none" }}
    >
      {lines.map((line, i) => (
        <tspan key={i} x={p.x} y="100" dy={`${(-(lines.length - 1) / 2 + i) * lh + 0.35}em`}>
          {line}
        </tspan>
      ))}
    </text>
  );
}

// La roue entière : les tranches, leurs traits, leurs textes, l'anneau et le disque du centre. `winner` : la tranche gagnante (elle s'éclaire), ou null.
// `textScale` : la taille du texte réglée pour la roulette dans la Gestion (en pourcentage, 100 par défaut).
export function FortuneWheelFace({ slices, winner = null, textScale = 100 }) {
  const n = slices.length;
  const s = 360 / n;
  return (
    <svg viewBox="0 0 200 200" style={{ width: "100%", height: "100%", display: "block" }} aria-hidden="true">
      {slices.map((_, k) => (
        <path key={k} d={slicePath(k, n)} fill={sliceTone(k, n)} data-slice={k} />
      ))}
      {winner !== null && <path d={slicePath(winner, n)} fill={COLORS.amber} fillOpacity="0.28" data-winner-slice={winner} style={{ animation: "fortuneWinIn .35s ease-out both" }} />}
      {slices.map((_, k) => (
        <path key={`l${k}`} d={`M 100 100 L ${pt(k * s, 98)}`} stroke={COLORS.amber} strokeOpacity="0.55" strokeWidth="0.8" strokeLinecap="round" />
      ))}
      {slices.map((text, k) => (
        <SliceLabel key={`t${k}`} text={text} k={k} n={n} bright={winner === k} textScale={textScale} />
      ))}
      <circle cx="100" cy="100" r="98" fill="none" stroke={COLORS.amber} strokeWidth="4" />
      <circle cx="100" cy="100" r={HUB_R} fill={NAVY} stroke={COLORS.amber} strokeWidth="2.5" />
    </svg>
  );
}

// La roue à plat en petit (liste de BibaPlay, titre des écrans) : l'anneau, six séparations et le disque du centre.
export function FortuneWheelDisc({ size = 24 }) {
  return (
    <span style={{ display: "block", width: size, height: size, borderRadius: "50%", background: NAVY, flexShrink: 0 }}>
      <svg viewBox="0 0 200 200" width={size} height={size} style={{ display: "block" }} aria-hidden="true">
        <circle cx="100" cy="100" r="95" fill="none" stroke={COLORS.amber} strokeWidth="9" />
        {[0, 1, 2, 3, 4, 5].map((k) => (
          <path key={k} d={`M 100 100 L ${pt(k * 60 + 30, 95)}`} stroke={COLORS.amber} strokeOpacity="0.7" strokeWidth="7" strokeLinecap="round" />
        ))}
        <circle cx="100" cy="100" r="24" fill={NAVY} stroke={COLORS.amber} strokeWidth="9" />
      </svg>
    </span>
  );
}

function TitleRow({ title }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: "10px", margin: "0 0 8px 0" }}>
      <span style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "46px", height: "46px", borderRadius: "50%", background: COLORS.paperAlt, flexShrink: 0 }}>
        <FortuneWheelDisc size={28} />
      </span>
      <h1 style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "26px", margin: 0 }}>{title}</h1>
    </div>
  );
}

// Une roulette choisie : la roue, qu'on touche pour la lancer, et le résultat dessous.
function WheelPlay({ wheel }) {
  const n = wheel.slices.length;
  const rotRef = useRef(0); // angle actuel de la roue, en degrés ; il grandit à chaque lancer
  const spinRef = useRef(null);
  const timerRef = useRef(null);
  const busyRef = useRef(false);
  const [phase, setPhase] = useState("idle"); // idle | spinning | landed
  const [winner, setWinner] = useState(null);
  const [stopAt, setStopAt] = useState(null);
  const [sound, setSoundState] = useState(getFortuneSound); // le bruit de la roue : activé ou coupé, gardé sur l'appareil
  const [history, setHistory] = useState(() => getHistory(wheel.id)); // les derniers résultats de cette roulette, gardés sur l'appareil
  const [historyOpen, setHistoryOpen] = useState(false);
  const confirmingRef = useRef(false);

  useEffect(
    () => () => {
      clearTimeout(timerRef.current);
      stopSpin(); // on quitte la roue : plus aucun tic
    },
    []
  );

  useEffect(() => {
    if (!historyOpen) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape" && !confirmingRef.current) setHistoryOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [historyOpen]);

  const clear = async () => {
    confirmingRef.current = true;
    const yes = await askConfirm({ title: "Vider l'historique ?", message: "Les résultats de cette roulette seront effacés de ton téléphone.", confirmLabel: "Vider", danger: true });
    confirmingRef.current = false;
    if (yes) setHistory(clearHistory(wheel.id));
  };

  const toggleSound = () => {
    const on = !sound;
    setFortuneSound(on);
    setSoundState(on);
    if (!on) stopSpin(); // couper le son en plein lancer fait taire les tics restants
  };

  const land = (target, index) => {
    busyRef.current = false;
    setStopAt(target);
    setWinner(index);
    setPhase("landed");
    setHistory(addResult(wheel.id, wheel.slices[index])); // le résultat entre dans l'historique de la roulette
  };

  const spin = () => {
    if (busyRef.current || historyOpen) return;
    busyRef.current = true;
    const from = rotRef.current;
    const plan = fortunePlan(from, n);
    rotRef.current = plan.to;
    setWinner(null);
    setPhase("spinning");
    const el = spinRef.current;
    if (reducedMotion() || !el) {
      if (el) {
        el.style.transition = "none";
        el.style.transform = `rotate(${plan.to}deg)`;
      }
      timerRef.current = setTimeout(() => land(plan.target, plan.index), 250);
      return;
    }
    el.style.transition = `transform ${plan.duration}ms cubic-bezier(${FORTUNE_EASING.join(", ")})`;
    el.style.transform = `rotate(${plan.to}deg)`;
    if (sound) playSpin(spinTickTimes(from, plan.to, n, plan.duration)); // un tic à chaque trait qui passe sous le pointeur, sur la même courbe que l'animation
    timerRef.current = setTimeout(() => land(plan.target, plan.index), plan.duration + 30);
  };

  return (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", minHeight: "380px" }}>
      <div data-play-area style={{ position: "relative", flex: 1, width: "100%", display: "flex", flexDirection: "column", alignItems: "center" }}>
        <div style={{ flex: 1, width: "100%", display: "flex", alignItems: "center", justifyContent: "center", padding: "22px 0 10px" }}>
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
            data-fortune-wheel
            data-phase={phase}
            data-slices={n}
            data-stop={stopAt === null ? "" : stopAt.toFixed(3)}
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
            }}
          >
            <div ref={spinRef} data-fortune-rotor style={{ position: "absolute", inset: 0, transform: "rotate(0deg)", willChange: "transform" }}>
              <FortuneWheelFace slices={wheel.slices} winner={winner} textScale={wheel.textScale} />
            </div>
            {/* Le pointeur, fixe, en haut : sa pointe entre dans la roue. */}
            <svg viewBox="0 0 200 200" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", overflow: "visible", pointerEvents: "none" }} aria-hidden="true">
              <path d="M 100 17 L 90 -6 L 110 -6 Z" fill={COLORS.pinkFluo} stroke={COLORS.pinkFluo} strokeWidth="3" strokeLinejoin="round" data-fortune-pointer />
            </svg>
          </div>
        </div>

        {/* Le résultat : la place est gardée pour que la roue ne bouge pas quand il apparaît. */}
        <div
          data-fortune-result
          aria-live="polite"
          style={{ minHeight: "84px", width: "100%", maxWidth: "400px", marginTop: "18px", display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center", fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "26px", lineHeight: 1.2, color: COLORS.amber, overflowWrap: "anywhere" }}
        >
          {phase === "landed" && winner !== null ? wheel.slices[winner] : ""}
        </div>

        {/* L'historique : une feuille qui recouvre la roue et le résultat (la rangée du bas reste visible, l'icône horloge la referme). */}
        {historyOpen && (
          <div
            data-fortune-history
            role="region"
            aria-label="Historique des résultats"
            style={{ position: "absolute", top: 0, bottom: 0, left: 0, right: 0, width: "100%", maxWidth: "400px", margin: "0 auto", zIndex: 2, boxSizing: "border-box", background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "12px", display: "flex", flexDirection: "column", overflow: "hidden" }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", padding: "12px 12px 8px 16px" }}>
              <div style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "17px", color: COLORS.ink }}>Historique</div>
              {history.length > 0 && (
                <button type="button" data-history-clear aria-label="Vider l'historique" title="Vider l'historique" onClick={clear} style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "36px", height: "36px", background: "none", border: "none", padding: 0, cursor: "pointer" }}>
                  <NavIcon name="x" size={18} color={COLORS.inkSoft} />
                </button>
              )}
            </div>
            {history.length === 0 ? (
              <div data-history-empty style={{ padding: "8px 16px", fontSize: "13.5px", color: COLORS.inkSoft }}>
                Aucun résultat pour le moment.
              </div>
            ) : (
              <ol data-history-list style={{ listStyle: "none", margin: 0, padding: "0 16px 8px", overflowY: "auto", flex: 1, minHeight: 0 }}>
                {history.map((h, i) => (
                  <li key={h.at + ":" + i} data-history-item style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: "12px", padding: "10px 0", borderTop: i === 0 ? "none" : `1px solid ${COLORS.paperAlt}` }}>
                    <span style={{ fontSize: "15px", fontWeight: i === 0 ? 800 : 600, color: i === 0 ? COLORS.amber : COLORS.ink, overflowWrap: "anywhere", minWidth: 0 }}>{h.text}</span>
                    <span style={{ fontSize: "12.5px", color: COLORS.inkSoft, flexShrink: 0 }}>{formatWhen(h.at)}</span>
                  </li>
                ))}
              </ol>
            )}
          </div>
        )}
      </div>

      {/* Le bouton du son, en bas à droite, à la même place et de la même façon que sur l'écran des dés (activé : anneau doré ; coupé : barré). */}
      <div data-controls-row style={{ display: "flex", justifyContent: "flex-end", alignItems: "center", gap: "12px", width: "100%", maxWidth: "400px", marginTop: "28px" }}>
        <button
          type="button"
          data-history-toggle
          aria-label="Historique"
          title="Historique"
          aria-expanded={historyOpen}
          onClick={() => setHistoryOpen(!historyOpen)}
          style={{
            width: "48px",
            height: "48px",
            borderRadius: "50%",
            border: "none",
            padding: 0,
            background: NAVY,
            boxShadow: historyOpen ? `0 0 0 2px ${COLORS.amber}` : `0 0 0 1px ${COLORS.paperAlt}`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer",
          }}
        >
          <NavIcon name="clock" size={22} color={historyOpen ? COLORS.amber : COLORS.inkSoft} />
        </button>
        <button
          type="button"
          data-sound-toggle
          aria-label={sound ? "Son activé" : "Son coupé"}
          aria-pressed={sound}
          onClick={toggleSound}
          style={{
            position: "relative",
            width: "48px",
            height: "48px",
            borderRadius: "50%",
            border: "none",
            padding: 0,
            background: NAVY,
            boxShadow: sound ? `0 0 0 2px ${COLORS.amber}` : `0 0 0 1px ${COLORS.paperAlt}`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer",
          }}
        >
          <NavIcon name="speaker" size={22} color={sound ? COLORS.amber : COLORS.inkSoft} />
          {!sound && (
            <svg viewBox="0 0 24 24" width="22" height="22" style={{ position: "absolute", left: "13px", top: "13px" }} aria-hidden="true" data-sound-slash>
              <path d="M4 4.5L20 20" stroke={COLORS.inkSoft} strokeWidth="1.9" strokeLinecap="round" />
            </svg>
          )}
        </button>
      </div>
    </div>
  );
}

export function FortuneWheelScreen({ onBack }) {
  const gameTitle = usePlayGameName("fortune"); // le nom réglé depuis la Gestion (Fonctionnalités → BibaPlay), sinon « The Fortune Wheel »
  const { wheels, loaded } = usePlayWheels(0); // la liste relit la table à chacune de ses ouvertures
  const [selected, setSelected] = useState(null); // la roulette choisie (copie au moment du choix : une relecture n'y change rien pendant qu'on joue)
  const back = selected ? () => setSelected(null) : onBack;

  return (
    <div style={{ padding: "8px 20px 28px", display: "flex", flexDirection: "column", flex: 1 }}>
      <PageHeader onBack={back} />
      <TitleRow title={selected ? selected.title : gameTitle} />

      {selected ? (
        <WheelPlay key={selected.id} wheel={selected} />
      ) : (
        <div style={{ marginTop: "14px" }}>
          {loaded && wheels.length === 0 && (
            <p data-fortune-empty style={{ fontSize: "13px", color: COLORS.inkSoft }}>
              Aucune roulette pour le moment.
            </p>
          )}
          {wheels.map((w) => (
            <button
              key={w.id}
              type="button"
              data-wheel-card={w.id}
              onClick={() => setSelected(w)}
              style={{ display: "flex", alignItems: "center", gap: "12px", width: "100%", boxSizing: "border-box", background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "12px", padding: "16px", marginBottom: "12px", cursor: "pointer", textAlign: "left" }}
            >
              <div style={{ fontSize: "14.5px", fontWeight: 700, color: COLORS.ink }}>{w.title}</div>
            </button>
          ))}
        </div>
      )}
      <style>{`@keyframes fortuneWinIn { from { opacity: 0; } to { opacity: 1; } }`}</style>

      <PageFooterNav onBack={back} />
    </div>
  );
}
