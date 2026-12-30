// ============================================================
// The Number Draw (BibaPlay) : de 1 à 9 numéros tirés au sort dans une plage au choix (de 1 à 100, par défaut de 1 à 100).
// On touche les boules pour tirer ; les chiffres défilent puis chaque boule s'arrête, de gauche à droite, sur son numéro.
// Les numéros sont tous différents (voir numberDraw.js). Un bouton passe de « ordre du tirage » à « croissant » sans refaire de tirage.
// Le tirage est fait AVANT l'animation ; l'animation ne fait que révéler ce résultat.
// ============================================================
import React, { useRef, useState, useEffect, useLayoutEffect } from "react";
import { COLORS } from "../constants.js";
import { NavIcon } from "./icons.jsx";
import { PageHeader, PageFooterNav } from "./ui.jsx";
import { diceLayout } from "../dice.js";
import { MIN_COUNT, MAX_COUNT, DEFAULT_COUNT, DRAW_TICK_MS, drawNumbers, orderNumbers, drawPlan, effectiveCount, setBound, rangeSize, randomInt } from "../numberDraw.js";
import { usePlayGameName } from "../data/playGames.js";
import { useResultHistory, HistoryToggle, HistorySheet } from "./ResultHistory.jsx";

const NAVY = "#0D1B2A";
const MAX_BALL = 190; // le diamètre d'une boule seule, en px

// La petite icône du jeu (liste de BibaPlay et titre de l'écran) : une boule bleu nuit cerclée de vert fluo, avec le numéro 7.
export function NumberBallMini({ size = 24 }) {
  return (
    <span
      aria-hidden="true"
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        width: size,
        height: size,
        borderRadius: "50%",
        background: NAVY,
        boxShadow: `inset 0 0 0 ${Math.max(1.5, Math.round(size * 0.08 * 2) / 2)}px ${COLORS.amber}`,
        flexShrink: 0,
        fontFamily: "'Urbanist', sans-serif",
        fontWeight: 800,
        fontSize: `${Math.round(size * 0.54)}px`,
        lineHeight: 1,
        color: COLORS.amber,
      }}
    >
      7
    </span>
  );
}

// Une boule : bleu nuit, anneau vert fluo, numéro en vert fluo. `state` : « idle » (pas encore tiré, un « ? »), « spin » (les chiffres défilent), « done ».
function Ball({ d, label, state, index }) {
  const text = String(label);
  const fontSize = text === "?" ? d * 0.5 : text.length >= 3 ? d * 0.36 : d * 0.46;
  const ring = Math.max(2.5, Math.round(d * 0.03 * 2) / 2);
  return (
    <div
      data-ball={index}
      data-ball-state={state}
      data-ball-value={state === "done" ? text : ""}
      style={{
        width: d,
        height: d,
        borderRadius: "50%",
        flexShrink: 0,
        background: "radial-gradient(circle at 38% 30%, #1B3A5C 0%, #0F2236 75%)",
        boxShadow: `inset 0 0 0 ${ring}px ${state === "idle" ? COLORS.paperAlt : COLORS.amber}`,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: "'Urbanist', sans-serif",
        fontWeight: 800,
        fontSize: `${fontSize}px`,
        lineHeight: 1,
        color: state === "idle" ? COLORS.inkSoft : COLORS.amber,
        opacity: state === "spin" ? 0.7 : 1,
        animation: state === "done" ? "ballPop .35s ease-out" : "none",
      }}
    >
      {text}
    </div>
  );
}

// Les petits boutons ronds du nombre de numéros.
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

// Une case de la plage (le plus petit ou le plus grand numéro) : des chiffres seulement, la largeur suit ce qui est écrit.
const boundStyle = (len) => ({
  width: `${Math.max(2, len) * 14 + 26}px`,
  height: "44px",
  boxSizing: "border-box",
  textAlign: "center",
  fontFamily: "'Urbanist', sans-serif",
  fontWeight: 800,
  fontSize: "22px",
  color: COLORS.amber,
  background: COLORS.surface,
  border: `2px solid ${COLORS.paperAlt}`,
  borderRadius: "12px",
  padding: 0,
  outline: "none",
});

export function NumberDrawScreen({ onBack }) {
  const gameTitle = usePlayGameName("numbers"); // le nom réglé depuis la Gestion (Fonctionnalités → BibaPlay), sinon « The Number Draw »
  const areaRef = useRef(null);
  const timerRef = useRef(null);
  const tickRef = useRef(null);
  const planRef = useRef(null);
  const busyRef = useRef(false);
  const [range, setRange] = useState({ min: 1, max: 100 });
  const [texts, setTexts] = useState({ min: "1", max: "100" });
  const [count, setCount] = useState(DEFAULT_COUNT);
  const [ascending, setAscending] = useState(false);
  const [drawn, setDrawn] = useState(null); // les numéros tirés, dans l'ordre du tirage (rien avant le premier tirage)
  const [phase, setPhase] = useState("idle"); // idle | drawing | landed
  const [drawId, setDrawId] = useState(0);
  const [anim, setAnim] = useState({ t: 0, vals: [] });
  const [box, setBox] = useState({ w: 350, h: 300 });
  const hist = useResultHistory("numbers", "ce jeu"); // les derniers tirages, gardés sur l'appareil

  const n = effectiveCount(count, range.min, range.max);
  const size = rangeSize(range.min, range.max);
  const drawing = phase === "drawing";

  useEffect(
    () => () => {
      clearTimeout(timerRef.current);
      clearInterval(tickRef.current);
    },
    []
  );

  // La place disponible pour les boules (elle suit la taille de l'écran) : leur taille en découle.
  useLayoutEffect(() => {
    const el = areaRef.current;
    if (!el) return undefined;
    const measure = () => setBox({ w: el.clientWidth, h: Math.max(0, el.clientHeight - 20) });
    measure();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    if (ro) ro.observe(el);
    window.addEventListener("resize", measure);
    return () => {
      if (ro) ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);

  const lay = diceLayout(n, box.w, box.h, 14, MAX_BALL);
  const d = Math.max(0, Math.min(lay.cell, MAX_BALL));

  const clearResult = () => {
    setDrawn(null);
    setPhase("idle");
  };

  // Une case de la plage est validée quand on la quitte (ou avec Entrée) : le nombre est ramené entre 1 et 100, l'autre borne suit si elles se croisent.
  const commit = (which) => {
    const next = setBound(range, which, texts[which]);
    setTexts({ min: String(next.min), max: String(next.max) });
    if (next.min !== range.min || next.max !== range.max) {
      setRange(next);
      clearResult();
    }
  };
  const typeBound = (which) => (e) => setTexts((t) => ({ ...t, [which]: e.target.value.replace(/\D/g, "").slice(0, 3) }));
  const boundProps = (which) => ({
    type: "text",
    inputMode: "numeric",
    pattern: "[0-9]*",
    autoComplete: "off",
    enterKeyHint: "done",
    value: texts[which],
    disabled: drawing,
    onChange: typeBound(which),
    onFocus: (e) => e.target.select(),
    onBlur: () => commit(which),
    onKeyDown: (e) => {
      if (e.key === "Enter") e.target.blur();
    },
    style: { ...boundStyle(texts[which].length), opacity: drawing ? 0.5 : 1 },
    "aria-label": which === "min" ? "Plus petit numéro" : "Plus grand numéro",
    [which === "min" ? "data-range-min" : "data-range-max"]: "",
  });

  const land = (text) => {
    busyRef.current = false;
    clearInterval(tickRef.current);
    setPhase("landed");
    hist.add(text); // le tirage entre dans l'historique, tel qu'il est montré : « 12, 47, 83 »
  };

  const draw = () => {
    if (busyRef.current || hist.open) return; // pas de tirage en cours, ni tant que l'historique recouvre les boules
    if (document.activeElement && document.activeElement.tagName === "INPUT") {
      document.activeElement.blur(); // la case est validée d'abord ; le tirage se fait au toucher suivant
      return;
    }
    busyRef.current = true;
    const result = drawNumbers(range.min, range.max, n);
    const text = orderNumbers(result, ascending).join(", "); // l'ordre des boules à cet instant (le bouton d'ordre est éteint pendant le tirage)
    setDrawn(result);
    setDrawId((i) => i + 1);
    setPhase("drawing");
    if (reducedMotion()) {
      setAnim({ t: 0, vals: [] });
      timerRef.current = setTimeout(() => land(text), 250);
      return;
    }
    const plan = drawPlan(result.length);
    planRef.current = plan;
    const randomVals = () => Array.from({ length: result.length }, () => range.min + randomInt(size));
    setAnim({ t: 0, vals: randomVals() });
    const t0 = performance.now();
    clearInterval(tickRef.current);
    tickRef.current = setInterval(() => {
      const t = performance.now() - t0;
      if (t >= plan.end) {
        land(text);
        return;
      }
      setAnim({ t, vals: randomVals() });
    }, DRAW_TICK_MS);
  };

  const changeCount = (next) => {
    if (drawing || next < MIN_COUNT || next > Math.min(MAX_COUNT, size)) return;
    setCount(next);
    clearResult();
  };

  // Ce que chaque boule montre.
  const shown = drawn ? orderNumbers(drawn, ascending) : null;
  const plan = planRef.current;
  const labelAndState = (i) => {
    if (!shown) return ["?", "idle"];
    if (phase === "landed" || reducedMotion()) return [shown[i], "done"];
    const stopped = plan && anim.t >= plan.stops[i];
    return stopped ? [shown[i], "done"] : [anim.vals[i] === undefined ? "?" : anim.vals[i], "spin"];
  };

  let k = 0;
  const rows = lay.lines.map((cnt, r) => (
    <div key={r} style={{ display: "flex", justifyContent: "center", gap: `${lay.gap}px` }}>
      {Array.from({ length: cnt }, () => {
        const i = k++;
        const [label, state] = labelAndState(i);
        return <Ball key={`${drawId}:${i}:${state}`} index={i} d={d} label={label} state={state} />;
      })}
    </div>
  ));

  return (
    <div style={{ padding: "8px 20px 28px", display: "flex", flexDirection: "column", flex: 1, overflowX: "clip" }}>
      <PageHeader onBack={onBack} />
      <div style={{ display: "flex", alignItems: "center", gap: "10px", margin: "0 0 8px 0" }}>
        <span style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "46px", height: "46px", borderRadius: "50%", background: COLORS.paperAlt, flexShrink: 0 }}>
          <NumberBallMini size={28} />
        </span>
        <h1 style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "26px", margin: 0 }}>{gameTitle}</h1>
      </div>

      <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", minHeight: "380px" }}>
        <div data-range-row style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "12px", margin: "12px 0 0 0" }}>
          <input {...boundProps("min")} />
          <span aria-hidden="true" style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 700, fontSize: "18px", color: COLORS.inkSoft }}>
            à
          </span>
          <input {...boundProps("max")} />
        </div>

        <div data-play-area style={{ position: "relative", flex: 1, minHeight: 0, width: "100%", display: "flex", flexDirection: "column" }}>
          <div
            ref={areaRef}
            role="button"
            tabIndex={0}
            onClick={draw}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                draw();
              }
            }}
            aria-label="Tirer les numéros"
            data-draw-area
            data-phase={phase}
            data-count={n}
            data-values={phase === "landed" && shown ? shown.join(",") : ""}
            style={{
              position: "relative",
              flex: 1,
              minHeight: 0,
              width: "100%",
              cursor: drawing ? "default" : "pointer",
              WebkitTapHighlightColor: "transparent",
              touchAction: "manipulation",
            }}
          >
            <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "10px 0" }}>
              <div data-ball-grid style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: `${lay.gap}px` }}>
                {rows}
              </div>
            </div>
            <span
              role="status"
              aria-live="polite"
              style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)", whiteSpace: "nowrap" }}
            >
              {phase === "landed" && shown ? `Numéros tirés : ${shown.join(", ")}` : ""}
            </span>
          </div>
          {hist.open && <HistorySheet history={hist.history} onClear={hist.clear} top={10} />}
        </div>

        <div data-controls-row style={{ display: "flex", justifyContent: "space-between", alignItems: "center", width: "100%", maxWidth: "400px", marginTop: "28px" }}>
          <div data-count-stepper style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <button type="button" data-count-dec aria-label="Moins de numéros" disabled={n <= MIN_COUNT || drawing} onClick={() => changeCount(n - 1)} style={roundBtn(n <= MIN_COUNT || drawing)}>
              <NavIcon name="minus" size={18} color={COLORS.amber} />
            </button>
            <span data-count-value aria-live="polite" style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "24px", color: COLORS.amber, minWidth: "30px", textAlign: "center" }}>
              {n}
            </span>
            <button type="button" data-count-inc aria-label="Plus de numéros" disabled={n >= Math.min(MAX_COUNT, size) || drawing} onClick={() => changeCount(n + 1)} style={roundBtn(n >= Math.min(MAX_COUNT, size) || drawing)}>
              <NavIcon name="plus" size={18} color={COLORS.amber} />
            </button>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <HistoryToggle open={hist.open} onClick={hist.toggle} />
            <button
              type="button"
              data-sort-toggle
              aria-label={ascending ? "Ordre croissant" : "Ordre du tirage"}
              aria-pressed={ascending}
              disabled={drawing}
              onClick={() => setAscending((a) => !a)}
              style={{
                position: "relative",
                width: "48px",
                height: "48px",
                borderRadius: "50%",
                border: "none",
                padding: 0,
                background: NAVY,
                boxShadow: ascending ? `0 0 0 2px ${COLORS.amber}` : `0 0 0 1px ${COLORS.paperAlt}`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: drawing ? "default" : "pointer",
                opacity: drawing ? 0.5 : 1,
              }}
            >
              <NavIcon name="sort" size={22} color={ascending ? COLORS.amber : COLORS.inkSoft} />
            </button>
          </div>
        </div>
      </div>
      <style>{`@keyframes ballPop { 0% { transform: scale(1); } 40% { transform: scale(1.14); } 100% { transform: scale(1); } }`}</style>

      <PageFooterNav onBack={onBack} />
    </div>
  );
}
