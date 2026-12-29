// ============================================================
// The Coin Flip (BibaPlay ; d'abord nommé « Pile ou face ») : une pièce que l'on touche pour la lancer.
// Face : le « B » de Bibamus. Pile : la bouteille et ses éclats.
// Le résultat est tiré au hasard (voir coinFlip.js) puis la pièce, en 3D, s'envole, tourne et retombe sur ce résultat.
// ============================================================
import React, { useRef, useState, useEffect } from "react";
import { COLORS } from "../constants.js";
import { PageHeader, PageFooterNav } from "./ui.jsx";
import { LOGO_B, LOGO_BOTTLE, LOGO_RAYS } from "./BibamusLogo.jsx";
import { flipCoin, halfTurnsFor, COIN_LABELS } from "../coinFlip.js";

const NAVY = "#0D1B2A";
const NAVY_LIGHT = "#16304A";
const RAY = "#F2F2E8";

const COIN_SIZE = 190; // diamètre de la pièce, en px
const COIN_THICKNESS = 14; // épaisseur de la tranche, en px
const RIM_LAYERS = 15; // nombre de disques empilés qui forment la tranche
const FLIGHT_MS = 1700; // durée du lancer
const TOSS_HEIGHT = 130; // hauteur du lancer, en px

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

  useEffect(() => () => clearTimeout(timerRef.current), []);

  const land = (side) => {
    flyingRef.current = false;
    setResult(side);
    setPhase("landed");
    setCount((c) => c + 1);
  };

  const flip = () => {
    if (flyingRef.current) return;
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
    const up = `translateY(${-TOSS_HEIGHT}px) scale(1.18)`;
    tossRef.current.animate(
      [
        { offset: 0, transform: "translateY(0) scale(1)", easing: "cubic-bezier(0.2, 0.7, 0.4, 1)" },
        { offset: 0.46, transform: up, easing: "cubic-bezier(0.6, 0, 0.8, 0.4)" },
        { offset: 0.88, transform: "translateY(0) scale(1)", easing: "cubic-bezier(0.2, 0.7, 0.4, 1)" },
        { offset: 0.94, transform: "translateY(-9px) scale(1.02)", easing: "cubic-bezier(0.6, 0, 0.8, 0.4)" },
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

  const rim = Array.from({ length: RIM_LAYERS }, (_, i) => {
    const z = -COIN_THICKNESS / 2 + (i * COIN_THICKNESS) / (RIM_LAYERS - 1);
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
        <h1 style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "26px", margin: 0 }}>The Coin Flip</h1>
      </div>

      <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: "380px" }}>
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
            margin: `${TOSS_HEIGHT + 20}px 0 0 0`,
            cursor: phase === "flying" ? "default" : "pointer",
            WebkitTapHighlightColor: "transparent",
            touchAction: "manipulation",
            position: "relative",
            width: COIN_SIZE,
            height: COIN_SIZE,
            perspective: "900px",
          }}
        >
          <div
            ref={shadowRef}
            style={{
              position: "absolute",
              left: "50%",
              bottom: -26,
              width: COIN_SIZE * 0.8,
              height: 22,
              marginLeft: -(COIN_SIZE * 0.8) / 2,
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
                  <div style={faceStyle(COIN_THICKNESS / 2 + 0.5, false)} data-coin-face="face">
                    <CoinFaceArt side="face" size={COIN_SIZE} />
                  </div>
                  <div style={faceStyle(COIN_THICKNESS / 2 + 0.5, true)} data-coin-face="pile">
                    <CoinFaceArt side="pile" size={COIN_SIZE} />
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
            marginTop: "46px",
            height: "34px",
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
      <style>{`@keyframes coinResultIn { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }`}</style>

      <PageFooterNav onBack={onBack} />
    </div>
  );
}
