// ============================================================
// The Dice Roll (BibaPlay) : de 1 à 9 dés à 6 faces qu'on lance en touchant les dés. Les dés sont de vrais cubes en 3D
// (CSS) qui tournent, rebondissent puis s'arrêtent avec la face tirée vers l'avant ; le total s'affiche dessous.
// Le tirage est fait AVANT l'animation (voir dice.js) ; le bruit des dés est fabriqué à la volée (voir diceSound.js) et se coupe d'un bouton.
// ============================================================
import React, { useRef, useState, useEffect, useLayoutEffect } from "react";
import { COLORS } from "../constants.js";
import { NavIcon } from "./icons.jsx";
import { PageHeader, PageFooterNav } from "./ui.jsx";
import { MIN_DICE, MAX_DICE, DEFAULT_DICE, PIPS, FACE_PLACE, rollDice, totalOf, nextDice, prevDice, diceLayout, restRot, rotCss, rollPlan, getSound, setSound } from "../dice.js";
import { playRoll } from "../diceSound.js";
import { usePlayGameName } from "../data/playGames.js";
import { useResultHistory, HistoryToggle, HistorySheet } from "./ResultHistory.jsx";

const NAVY = "#0D1B2A";
const FACES = [1, 2, 3, 4, 5, 6];
// Les faces visibles au départ (neuf valeurs, une par dé possible) : un mélange quelconque, pas de lancer.
const START_VALUES = [5, 2, 6, 3, 4, 1, 3, 6, 2];
const TOTAL_HEIGHT = 72;
const TOTAL_GAP = 12; // l'espace entre les dés et le total
const TOP_PAD = 34; // l'espace entre le titre et la première rangée de dés (10 avant le 2026-12-29, 19:01 : « un peu augmenter l'espace entre la première rangée de dés et le titre »)
const BOTTOM_PAD = 4;

// Une face du dé : un carré arrondi bleu nuit, un fin contour vert fluo et ses points.
function DieFace({ value, size }) {
  return (
    <div
      data-die-face={value}
      style={{
        position: "absolute",
        inset: 0,
        borderRadius: `${Math.round(size * 0.2)}px`,
        background: `linear-gradient(145deg, #1B3A5C 0%, #0F2236 70%)`,
        boxShadow: `inset 0 0 0 ${Math.max(2.5, Math.round(size * 0.03 * 2) / 2)}px ${COLORS.amber}`,
        transform: `${FACE_PLACE[value]} translateZ(${size / 2}px)`.trim(),
        backfaceVisibility: "hidden",
        WebkitBackfaceVisibility: "hidden",
      }}
    >
      <svg viewBox="0 0 100 100" width="100%" height="100%" style={{ display: "block" }} aria-hidden="true">
        {PIPS[value].map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="8.5" fill={COLORS.amber} />
        ))}
      </svg>
    </div>
  );
}

// La petite icône du jeu (liste de BibaPlay et titre de l'écran) : un dé montrant le 5, légèrement penché, sur un rond bleu nuit.
export function DiceMiniDisc({ size = 24 }) {
  return (
    <span style={{ display: "block", width: size, height: size, borderRadius: "50%", background: NAVY, flexShrink: 0 }}>
      <svg viewBox="0 0 200 200" width={size} height={size} style={{ display: "block" }} aria-hidden="true">
        <g transform="rotate(-12 100 100)">
          <rect x="42" y="42" width="116" height="116" rx="26" fill="none" stroke={COLORS.amber} strokeWidth="11" />
          {[[74, 74], [126, 74], [100, 100], [74, 126], [126, 126]].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r="11" fill={COLORS.amber} />
          ))}
        </g>
      </svg>
    </span>
  );
}

// Les petits boutons ronds du nombre de dés.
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

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const norm = (a) => ((((a + 180) % 360) + 360) % 360) - 180; // le même angle ramené entre -180° et 180° (aucun changement visible)

export function DiceRollScreen({ onBack }) {
  const gameTitle = usePlayGameName("dice"); // le nom réglé depuis la Gestion (Fonctionnalités → BibaPlay), sinon « The Dice Roll »
  const areaRef = useRef(null);
  const cubeEls = useRef([]);
  const hopEls = useRef([]);
  const rotRef = useRef(START_VALUES.map((v) => restRot(v)));
  const timerRef = useRef(null);
  const busyRef = useRef(false);
  const [count, setCountState] = useState(DEFAULT_DICE);
  const [sound, setSoundState] = useState(getSound);
  const hist = useResultHistory("dice", "ce jeu"); // les derniers lancers, gardés sur l'appareil
  const [values, setValues] = useState(START_VALUES); // la face visible de chaque dé (neuf cases ; seuls les `count` premiers sont affichés)
  const [phase, setPhase] = useState("idle"); // idle | rolling | landed
  const [total, setTotal] = useState(null);
  const [box, setBox] = useState({ w: 350, h: 300 });

  useEffect(() => () => clearTimeout(timerRef.current), []);

  // La place disponible pour les dés (elle suit la taille de l'écran) : la taille des dés en découle.
  useLayoutEffect(() => {
    const el = areaRef.current;
    if (!el) return undefined;
    const measure = () => setBox({ w: el.clientWidth, h: Math.max(0, el.clientHeight - TOP_PAD - BOTTOM_PAD - TOTAL_HEIGHT - TOTAL_GAP) });
    measure();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    if (ro) ro.observe(el);
    window.addEventListener("resize", measure);
    return () => {
      if (ro) ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);

  const lay = diceLayout(count, box.w, box.h);

  const land = (vals) => {
    busyRef.current = false;
    // On ramène les angles dans une plage courte : l'orientation est identique, rien ne bouge à l'écran.
    vals.forEach((_, i) => {
      const r = rotRef.current[i];
      const n = { rx: norm(r.rx), ry: norm(r.ry), rz: norm(r.rz) };
      rotRef.current[i] = n;
      const el = cubeEls.current[i];
      if (el) {
        el.style.transition = "none";
        el.style.transform = rotCss(n);
      }
    });
    setValues((prev) => prev.map((v, i) => (i < vals.length ? vals[i] : v)));
    setTotal(totalOf(vals));
    setPhase("landed");
    hist.add(vals.length > 1 ? `${vals.join(" + ")} = ${totalOf(vals)}` : String(vals[0])); // le lancer entre dans l'historique : « 3 + 5 = 8 » (avec un seul dé : « 4 »)
  };

  const roll = () => {
    if (busyRef.current || hist.open) return; // pas de lancer tant que l'historique recouvre les dés
    busyRef.current = true;
    const vals = rollDice(count);
    const plans = vals.map((v, i) => rollPlan(rotRef.current[i], v));
    const reduced = reducedMotion();
    const areaTop = areaRef.current ? areaRef.current.getBoundingClientRect().top : 0;
    setTotal(null);
    setPhase("rolling");
    plans.forEach((p, i) => {
      const el = cubeEls.current[i];
      rotRef.current[i] = p.to;
      if (!el) return;
      if (reduced) {
        el.style.transition = "none";
        el.style.transform = rotCss(p.to);
        return;
      }
      el.style.transition = `transform ${p.duration}ms cubic-bezier(0.16, 0.6, 0.22, 1)`;
      el.style.transform = rotCss(p.to);
      // Le dé saute puis rebondit deux fois en s'arrêtant, avec la rotation (l'aspect seulement).
      const hop = hopEls.current[i];
      if (hop && hop.animate) {
        // La hauteur du saut ne dépasse pas la place libre au-dessus du dé dans la zone (les dés de la première ligne ne montent pas sur le titre).
        const room = Math.max(0, hop.getBoundingClientRect().top - areaTop - lay.size * 0.25);
        const h = Math.min(46, lay.size * 0.4, room) * (0.75 + Math.random() * 0.5);
        const up = `translateY(${-h}px) scale(1.08)`;
        hop.animate(
          [
            { offset: 0, transform: "translateY(0) scale(1)", easing: "cubic-bezier(0.2, 0.7, 0.4, 1)" },
            { offset: 0.34, transform: up, easing: "cubic-bezier(0.6, 0, 0.8, 0.4)" },
            { offset: 0.7, transform: "translateY(0) scale(1)", easing: "cubic-bezier(0.2, 0.7, 0.4, 1)" },
            { offset: 0.8, transform: `translateY(${-h * 0.22}px) scale(1.03)`, easing: "cubic-bezier(0.6, 0, 0.8, 0.4)" },
            { offset: 0.89, transform: "translateY(0) scale(1)", easing: "cubic-bezier(0.2, 0.7, 0.4, 1)" },
            { offset: 0.94, transform: `translateY(${-h * 0.06}px) scale(1.01)`, easing: "cubic-bezier(0.6, 0, 0.8, 0.4)" },
            { offset: 1, transform: "translateY(0) scale(1)" },
          ],
          { duration: p.duration, fill: "none" }
        );
      }
    });
    if (!reduced && sound) playRoll(plans.map((p) => p.duration));
    timerRef.current = setTimeout(() => land(vals), reduced ? 250 : Math.max(...plans.map((p) => p.duration)) + 30);
  };

  // Changer le nombre de dés (pas pendant un lancer) : le total d'avant ne correspond plus, il s'efface.
  const setCount = (n) => {
    if (busyRef.current || n === count) return;
    setCountState(n);
    setTotal(null);
    setPhase("idle");
  };

  const toggleSound = () => {
    const on = !sound;
    setSound(on);
    setSoundState(on);
  };

  const rolling = phase === "rolling";
  const slot = lay.size; // le côté du dé dessiné ; sa case (lay.cell) est un peu plus grande

  let k = 0;
  const rows = lay.lines.map((n, r) => (
    <div key={r} style={{ display: "flex", justifyContent: "center", gap: `${lay.gap}px` }}>
      {Array.from({ length: n }, () => {
        const i = k++;
        return (
          <div key={i} data-die={i} data-die-value={values[i]} style={{ width: lay.cell, height: lay.cell, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <div ref={(el) => { hopEls.current[i] = el; }} data-die-body style={{ width: slot, height: slot, position: "relative", willChange: "transform" }}>
              <div style={{ position: "absolute", inset: 0, perspective: `${slot * 5}px` }}>
                {/* Le cube est reculé de la moitié de son côté : la face avant est dans le plan de l'écran, à sa vraie taille, quand le dé est à plat. */}
                <div style={{ position: "absolute", inset: 0, transformStyle: "preserve-3d", WebkitTransformStyle: "preserve-3d", transform: `translateZ(${-slot / 2}px)` }}>
                  <div
                    ref={(el) => {
                      cubeEls.current[i] = el;
                      if (el && !el.dataset.init) {
                        el.dataset.init = "1";
                        el.style.transform = rotCss(rotRef.current[i]);
                      }
                    }}
                    data-die-cube
                    style={{ position: "absolute", inset: 0, transformStyle: "preserve-3d", WebkitTransformStyle: "preserve-3d", willChange: "transform" }}
                  >
                    {FACES.map((v) => (
                      <DieFace key={v} value={v} size={slot} />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  ));

  return (
    <div style={{ padding: "8px 20px 28px", display: "flex", flexDirection: "column", flex: 1, overflowX: "clip" }}>
      <PageHeader onBack={onBack} />
      <div style={{ display: "flex", alignItems: "center", gap: "10px", margin: "0 0 8px 0" }}>
        <span style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "46px", height: "46px", borderRadius: "50%", background: COLORS.paperAlt, flexShrink: 0 }}>
          <DiceMiniDisc size={28} />
        </span>
        <h1 style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "26px", margin: 0 }}>{gameTitle}</h1>
      </div>

      <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", minHeight: "380px" }}>
        <div data-play-area style={{ position: "relative", flex: 1, minHeight: 0, width: "100%", display: "flex", flexDirection: "column" }}>
          <div
            ref={areaRef}
            role="button"
            tabIndex={0}
            onClick={roll}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                roll();
              }
            }}
            aria-label="Lancer les dés"
            data-dice-area
            data-phase={phase}
            data-count={count}
            data-values={phase === "landed" ? values.slice(0, count).join(",") : ""}
            data-total={total === null ? "" : total}
            style={{
              position: "relative",
              flex: 1,
              minHeight: 0,
              width: "100%",
              cursor: rolling ? "default" : "pointer",
              WebkitTapHighlightColor: "transparent",
              touchAction: "manipulation",
            }}
          >
            <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: `${TOP_PAD}px 0 ${BOTTOM_PAD}px` }}>
              <div data-dice-grid style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: `${lay.gap}px` }}>{rows}</div>
              <div data-dice-total aria-live="polite" style={{ marginTop: `${TOTAL_GAP}px`, height: `${TOTAL_HEIGHT}px`, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "56px", lineHeight: 1, color: COLORS.amber }}>
                {total !== null && <span key={total + ":" + count} style={{ animation: "diceTotalIn .3s ease-out both" }}>{total}</span>}
              </div>
            </div>
          </div>
          {/* L'historique : une feuille qui recouvre les dés (la rangée du bas reste visible, l'icône horloge la referme). */}
          {hist.open && <HistorySheet history={hist.history} onClear={hist.clear} />}
        </div>

        <div data-controls-row style={{ display: "flex", justifyContent: "space-between", alignItems: "center", width: "100%", maxWidth: "400px", marginTop: "28px" }}>
          <div data-dice-stepper style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <button type="button" data-dice-dec aria-label="Moins de dés" disabled={count === MIN_DICE || rolling} onClick={() => setCount(prevDice(count))} style={roundBtn(count === MIN_DICE || rolling)}>
              <NavIcon name="minus" size={18} color={COLORS.amber} />
            </button>
            <span data-dice-value aria-live="polite" style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "24px", color: COLORS.amber, minWidth: "44px", textAlign: "center" }}>
              {count}
              <span style={{ fontSize: "16px" }}>D</span>
            </span>
            <button type="button" data-dice-inc aria-label="Plus de dés" disabled={count === MAX_DICE || rolling} onClick={() => setCount(nextDice(count))} style={roundBtn(count === MAX_DICE || rolling)}>
              <NavIcon name="plus" size={18} color={COLORS.amber} />
            </button>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <HistoryToggle open={hist.open} onClick={hist.toggle} />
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
      </div>
      <style>{`@keyframes diceTotalIn { from { opacity: 0; transform: scale(0.8); } to { opacity: 1; transform: scale(1); } }`}</style>

      <PageFooterNav onBack={onBack} />
    </div>
  );
}
