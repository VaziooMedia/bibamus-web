// ============================================================
// The Coin Flip (BibaPlay ; d'abord nommé « Pile ou face ») : une pièce que l'on touche pour la lancer.
// Face : le « B » de Bibamus. Pile : la bouteille et ses éclats.
// Le résultat est tiré au hasard (voir coinFlip.js) puis la pièce, en 3D, s'envole, tourne et retombe sur ce résultat.
// ============================================================
import React, { useRef, useState, useEffect, useLayoutEffect } from "react";
import { COLORS } from "../constants.js";
import { PageHeader, PageFooterNav } from "./ui.jsx";
import { LOGO_B, LOGO_BOTTLE, LOGO_RAYS } from "./BibamusLogo.jsx";
import { flipCoin, halfTurnsFor, COIN_LABELS, coinLayout } from "../coinFlip.js";
import { usePlayGameName } from "../data/playGames.js";
import { useResultHistory, HistoryToggle, HistorySheet } from "./ResultHistory.jsx";

const NAVY = "#0D1B2A";
const NAVY_LIGHT = "#16304A";
const RAY = "#F2F2E8";

const FLIGHT_MS = 1700; // durée du lancer
// Le diamètre de la pièce (jusqu'à 260 px, 190 avant le 2026-12-29 à 19:00), l'épaisseur de sa tranche, la hauteur du lancer et la perspective
// viennent de coinLayout (coinFlip.js), selon la place de la zone entre le titre et le bas de l'écran.

// Le dessin d'une face, sur un carré de 200 : un anneau vert fluo au bord, puis le B ou la bouteille avec ses éclats.
// Les tailles reprennent celles des icônes de l'app (le logo est plus haut que le B parce qu'il est plus étroit).
export function CoinFaceArt({ side, size }) {
  return (
    <svg viewBox="0 0 200 200" width={size} height={size} style={{ display: "block" }} aria-hidden="true">
      <circle cx="100" cy="100" r="98" fill="none" stroke={COLORS.amber} strokeWidth="4" />
      <circle cx="100" cy="100" r="88" fill="none" stroke={COLORS.amber} strokeOpacity="0.3" strokeWidth="1.5" />
      {side === "face" ? (
        <g transform="translate(100 100) scale(0.349) translate(-143 -311.5)" fill={COLORS.amber} fillRule="evenodd">
          <path d={LOGO_B} />
        </g>
      ) : (
        <g transform="translate(100 100) scale(0.309) translate(-370 -230)" fillRule="evenodd">
          <path d={LOGO_BOTTLE} fill={COLORS.amber} />
          {Object.entries(LOGO_RAYS).map(([id, d]) => (
            <path key={id} d={d} fill={RAY} />
          ))}
        </g>
      )}
    </svg>
  );
}

// Une face à plat (sans 3D), ronde, pour les petites vignettes (liste de BibaPlay, titre de l'écran).
export function CoinFaceDisc({ side = "face", size = 24 }) {
  return (
    <span style={{ display: "block", width: size, height: size, borderRadius: "50%", background: NAVY, flexShrink: 0 }}>
      <CoinFaceArt side={side} size={size} />
    </span>
  );
}

const faceStyle = (z, flip) => ({
  position: "absolute",
  inset: 0,
  borderRadius: "50%",
  background: `radial-gradient(circle at 50% 38%, ${NAVY_LIGHT} 0%, ${NAVY} 72%)`,
  transform: `${flip ? "rotateX(180deg) " : ""}translateZ(${z}px)`,
  backfaceVisibility: "hidden",
  WebkitBackfaceVisibility: "hidden",
});

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function CoinFlipScreen({ onBack }) {
  const gameTitle = usePlayGameName("coin"); // le nom réglé depuis la Gestion (Fonctionnalités → BibaPlay), sinon « The Coin Flip »
  const coinRef = useRef(null);
  const tossRef = useRef(null);
  const wobbleRef = useRef(null);
  const shadowRef = useRef(null);
  const rotRef = useRef(0); // rotation actuelle de la pièce, toujours un multiple de 180° (0 = « face », le B, vers le haut)
  const timerRef = useRef(null);
  const flyingRef = useRef(false); // vrai pendant le vol : on ne relance pas la pièce en l'air
  const [phase, setPhase] = useState("idle"); // idle | flying | landed
  const [result, setResult] = useState(null);
  const [count, setCount] = useState(0);
  const hist = useResultHistory("coin", "ce jeu"); // les derniers lancers, gardés sur l'appareil
  const zoneRef = useRef(null);
  const [geo, setGeo] = useState(() => coinLayout(350, 560));

  useEffect(() => () => clearTimeout(timerRef.current), []);

  // La place disponible (la zone entre le titre et le bas de l'écran) : la taille de la pièce et de son lancer en découlent.
  useLayoutEffect(() => {
    const el = zoneRef.current;
    if (!el) return undefined;
    const measure = () => {
      const g = coinLayout(el.clientWidth, el.clientHeight);
      setGeo((prev) => (prev.size === g.size && prev.toss === g.toss ? prev : g));
    };
    measure();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    if (ro) ro.observe(el);
    window.addEventListener("resize", measure);
    return () => {
      if (ro) ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);

  const land = (side) => {
    flyingRef.current = false;
    setResult(side);
    setPhase("landed");
    setCount((c) => c + 1);
    hist.add(COIN_LABELS[side]); // le lancer entre dans l'historique : « Pile » ou « Face »
  };

  const flip = () => {
    if (flyingRef.current || hist.open) return; // pas de lancer en l'air, ni tant que l'historique recouvre la pièce
    flyingRef.current = true;
    const side = flipCoin();
    const from = (rotRef.current / 180) % 2 === 0 ? "face" : "pile";
    const to = rotRef.current + halfTurnsFor(from, side) * 180;
    rotRef.current = to;
    setPhase("flying");
    setResult(null);
    const coin = coinRef.current;
    if (reducedMotion() || !coin || !tossRef.current.animate) {
      if (coin) {
        coin.style.transition = "none";
        coin.style.transform = `rotateX(${to}deg)`;
      }
      timerRef.current = setTimeout(() => land(side), 250);
      return;
    }
    coin.style.transition = `transform ${FLIGHT_MS}ms cubic-bezier(0.3, 0.55, 0.4, 1)`;
    coin.style.transform = `rotateX(${to}deg)`;
    const up = `translateY(${-geo.toss}px) scale(1.18)`;
    tossRef.current.animate(
      [
        { offset: 0, transform: "translateY(0) scale(1)", easing: "cubic-bezier(0.2, 0.7, 0.4, 1)" },
        { offset: 0.46, transform: up, easing: "cubic-bezier(0.6, 0, 0.8, 0.4)" },
        { offset: 0.88, transform: "translateY(0) scale(1)", easing: "cubic-bezier(0.2, 0.7, 0.4, 1)" },
        { offset: 0.94, transform: `translateY(${-geo.bounce}px) scale(1.02)`, easing: "cubic-bezier(0.6, 0, 0.8, 0.4)" },
        { offset: 1, transform: "translateY(0) scale(1)" },
      ],
      { duration: FLIGHT_MS, fill: "none" }
    );
    // Un léger balancement de côté pendant le vol, qui revient à plat à l'arrivée (l'aspect seulement).
    const tilt = (Math.random() < 0.5 ? -1 : 1) * (8 + Math.random() * 10);
    wobbleRef.current.animate(
      [{ transform: "rotateZ(0deg)" }, { transform: `rotateZ(${tilt}deg)`, offset: 0.5 }, { transform: "rotateZ(0deg)" }],
      { duration: FLIGHT_MS * 0.88, easing: "ease-in-out", fill: "none" }
    );
    // L'ombre au sol rétrécit quand la pièce monte, puis revient.
    shadowRef.current.animate(
      [
        { offset: 0, transform: "scale(1)", opacity: 0.55 },
        { offset: 0.46, transform: "scale(0.55)", opacity: 0.22 },
        { offset: 0.88, transform: "scale(1)", opacity: 0.55 },
        { offset: 1, transform: "scale(1)", opacity: 0.55 },
      ],
      { duration: FLIGHT_MS, easing: "ease-in-out", fill: "none" }
    );
    timerRef.current = setTimeout(() => land(side), FLIGHT_MS + 20);
  };

  const SIZE = geo.size;
  const rim = Array.from({ length: geo.layers }, (_, i) => {
    const z = -geo.thickness / 2 + (i * geo.thickness) / (geo.layers - 1);
    return (
      <div
        key={i}
        style={{
          position: "absolute",
          inset: 0,
          borderRadius: "50%",
          background: i % 2 === 0 ? COLORS.amberDark : "#1B8F39",
          transform: `translateZ(${z}px)`,
        }}
      />
    );
  });

  return (
    <div style={{ padding: "8px 20px 28px", display: "flex", flexDirection: "column", flex: 1 }}>
      <PageHeader onBack={onBack} />
      <div style={{ display: "flex", alignItems: "center", gap: "10px", margin: "0 0 8px 0" }}>
        <span
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: "46px",
            height: "46px",
            borderRadius: "50%",
            background: COLORS.paperAlt,
            flexShrink: 0,
          }}
        >
          <CoinFaceDisc side="face" size={28} />
        </span>
        <h1 style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "26px", margin: 0 }}>{gameTitle}</h1>
      </div>

      <div ref={zoneRef} data-coin-zone data-play-area style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", minHeight: "380px", position: "relative" }}>
        <div data-coin-holder style={{ position: "relative", width: SIZE, height: SIZE, flexShrink: 0, visibility: hist.open ? "hidden" : "visible" }}>
          <div
            role="button"
            tabIndex={0}
            onClick={flip}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                flip();
              }
            }}
            aria-label="Lancer la pièce"
            data-coin-button
            data-phase={phase}
            style={{
              cursor: phase === "flying" ? "default" : "pointer",
              WebkitTapHighlightColor: "transparent",
              touchAction: "manipulation",
              position: "relative",
              width: SIZE,
              height: SIZE,
              perspective: `${geo.perspective}px`,
            }}
          >
            <div
              ref={shadowRef}
              style={{
                position: "absolute",
                left: "50%",
                bottom: -geo.shadowDrop,
                width: SIZE * 0.8,
                height: geo.shadowHeight,
                marginLeft: -(SIZE * 0.8) / 2,
                borderRadius: "50%",
                background: "radial-gradient(ellipse at center, rgba(0,0,0,0.75) 0%, rgba(0,0,0,0) 70%)",
                opacity: 0.55,
              }}
            />
            <div ref={tossRef} style={{ position: "absolute", inset: 0, transformStyle: "preserve-3d" }}>
              <div style={{ position: "absolute", inset: 0, transform: "rotateX(-14deg)", transformStyle: "preserve-3d" }}>
                <div ref={wobbleRef} style={{ position: "absolute", inset: 0, transformStyle: "preserve-3d" }}>
                  <div ref={coinRef} data-coin style={{ position: "absolute", inset: 0, transformStyle: "preserve-3d", transform: "rotateX(0deg)" }}>
                    {rim}
                    <div style={faceStyle(geo.thickness / 2 + 0.5, false)} data-coin-face="face">
                      <CoinFaceArt side="face" size={SIZE} />
                    </div>
                    <div style={faceStyle(geo.thickness / 2 + 0.5, true)} data-coin-face="pile">
                      <CoinFaceArt side="pile" size={SIZE} />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div
            key={count}
            role="status"
            aria-live="polite"
            data-coin-result={result || ""}
            style={{
              position: "absolute",
              left: -40,
              right: -40,
              top: SIZE + geo.resultGap,
              height: "34px",
              textAlign: "center",
              pointerEvents: "none",
              fontFamily: "'Urbanist', sans-serif",
              fontWeight: 800,
              fontSize: "26px",
              color: COLORS.amber,
              opacity: result ? 1 : 0,
              animation: result ? "coinResultIn .3s ease-out both" : "none",
            }}
          >
            {result ? COIN_LABELS[result] : ""}
          </div>
        </div>
        {hist.open && <HistorySheet history={hist.history} onClear={hist.clear} bottom={76} />}
        {/* L'icône horloge : posée sur le bas de la zone, à la place exacte de celle des autres jeux (la pièce n'a pas de bouton son, elle est donc tout à droite) ; la zone et la taille de la pièce ne changent pas. */}
        <div data-controls-row style={{ position: "absolute", left: 0, right: 0, bottom: 0, margin: "0 auto", width: "100%", maxWidth: "400px", display: "flex", justifyContent: "flex-end", alignItems: "center", zIndex: 3, pointerEvents: "none" }}>
          <span style={{ display: "flex", pointerEvents: "auto" }}>
            <HistoryToggle open={hist.open} onClick={hist.toggle} />
          </span>
        </div>
      </div>
      <style>{`@keyframes coinResultIn { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }`}</style>

      <PageFooterNav onBack={onBack} />
    </div>
  );
}
