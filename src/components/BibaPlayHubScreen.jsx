// ============================================================
// BibaPlay — la page d'accueil de la plateforme de jeux Bibamus.
// Predict (pronostics sportifs) est le premier jeu ; d'autres
// arriveront plus tard, chacun avec sa propre fiche ici.
// ============================================================
import React, { useState, useEffect } from "react";
import { COLORS } from "../constants.js";
import { NavIcon } from "./icons.jsx";
import { PageHeader, PageFooterNav } from "./ui.jsx";
import bibaplayIconUrl from "../assets/brand/bibaplay.svg";
import predictIconUrl from "../assets/brand/predict.svg";
import { CoinFaceDisc } from "./CoinFlipScreen.jsx";
import { SpinWheelDisc } from "./SpinWheelScreen.jsx";
import { DiceMiniDisc } from "./DiceRollScreen.jsx";
import { NumberBallMini } from "./NumberDrawScreen.jsx";
import { loadPlayGames, getCachedPlayGames, PLAY_GAME_DEFAULTS } from "../data/playGames.js";

export function BibaPlayHubScreen({ onBack, onSelectPredict, onSelectCoin, onSelectWheel, onSelectDice, onSelectNumbers }) {
  // État de chaque jeu (Actif / Grisé / Masqué), leur ordre, leur nom et leur texte explicatif, réglés depuis la plateforme de gestion (Fonctionnalités → BibaPlay) pour tous les pays :
  // le dernier état connu de cet appareil s'affiche tout de suite, puis la lecture le met à jour ; si elle échoue, rien ne change (et sans rien d'enregistré, c'est l'état d'origine).
  const [playGames, setPlayGames] = useState(() => getCachedPlayGames() || PLAY_GAME_DEFAULTS);
  useEffect(() => {
    let cancelled = false;
    loadPlayGames().then((result) => {
      if (!cancelled && result) setPlayGames(result);
    });
    return () => {
      cancelled = true;
    };
  }, []);
  const gameCards = {
    predict: { name: "Predict", subtitle: "Pronostics sportifs entre amis, sans argent réel", icon: <img src={predictIconUrl} alt="" style={{ width: "24px", height: "24px", display: "block" }} />, onClick: onSelectPredict },
    coin: { name: "The Coin Flip", subtitle: "Lance une pièce, le hasard décide", icon: <CoinFaceDisc side="face" size={24} />, onClick: onSelectCoin },
    spin: { name: "The Lucky Spin", subtitle: "La flèche ou la bouteille choisit au hasard", icon: <SpinWheelDisc size={24} />, onClick: onSelectWheel },
    dice: { name: "The Dice Roll", subtitle: "Lance jusqu'à 9 dés, le total s'affiche", icon: <DiceMiniDisc size={24} />, onClick: onSelectDice },
    numbers: { name: "The Number Draw", subtitle: "Tire jusqu'à 9 numéros au hasard", icon: <NumberBallMini size={24} />, onClick: onSelectNumbers },
  };
  const games = playGames.order.filter((k) => playGames.status[k] !== "hidden").map((k) => ({ key: k, ...gameCards[k] }));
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
          <img src={bibaplayIconUrl} alt="" style={{ width: "24px", height: "24px", display: "block" }} />
        </span>
        <h1 style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "26px", margin: 0 }}>
          Biba<span style={{ color: COLORS.amber }}>Play</span>
        </h1>
      </div>
      <p style={{ fontSize: "13px", color: COLORS.inkSoft, marginBottom: "22px" }}>Jeux et défis autour d'un verre, entre amis.</p>

      {/* Les jeux : leur état (Actif / Grisé « Soon » / Masqué), leur ordre, leur nom et leur texte explicatif viennent de la plateforme de gestion (Fonctionnalités → BibaPlay). */}
      {games.map((g) => {
        const live = playGames.status[g.key] === "active";
        return (
          <div key={g.key} data-game-card={g.key} data-live={live ? "1" : "0"} style={{ position: "relative", marginBottom: "12px" }}>
            <button
              onClick={live ? g.onClick : undefined}
              disabled={!live}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "12px",
                width: "100%",
                boxSizing: "border-box",
                background: COLORS.surface,
                border: `2px solid ${COLORS.paperAlt}`,
                borderRadius: "12px",
                padding: "16px",
                cursor: live ? "pointer" : "not-allowed",
                opacity: live ? 1 : 0.55,
                textAlign: "left",
              }}
            >
              {g.icon}
              <div>
                <div style={{ fontSize: "14.5px", fontWeight: 700, color: COLORS.ink }}>{playGames.names[g.key] || g.name}</div>
                <div style={{ fontSize: "12px", color: COLORS.inkSoft }}>{playGames.subtitles[g.key] || g.subtitle}</div>
              </div>
            </button>
            {!live && (
              <span style={{ position: "absolute", top: "-7px", right: "12px", fontSize: "9px", fontWeight: 700, letterSpacing: "0.5px", color: COLORS.pinkFluo, background: COLORS.paperAlt, borderRadius: "999px", padding: "3px 8px" }}>Soon</span>
            )}
          </div>
        );
      })}

      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "12px",
          background: COLORS.surface,
          border: `2px solid ${COLORS.paperAlt}`,
          borderRadius: "12px",
          padding: "16px",
          opacity: 0.5,
        }}
      >
        <NavIcon name="activity" size={24} color={COLORS.inkSoft} />
        <div>
          <div style={{ fontSize: "14.5px", fontWeight: 700, color: COLORS.ink }}>D'autres jeux</div>
          <div style={{ fontSize: "12px", color: COLORS.inkSoft }}>Bientôt</div>
        </div>
      </div>

      <PageFooterNav onBack={onBack} />
    </div>
  );
}
