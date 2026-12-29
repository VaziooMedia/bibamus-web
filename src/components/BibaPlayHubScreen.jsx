// ============================================================
// BibaPlay — la page d'accueil de la plateforme de jeux Bibamus.
// Predict (pronostics sportifs) est le premier jeu ; d'autres
// arriveront plus tard, chacun avec sa propre fiche ici.
// ============================================================
import React from "react";
import { COLORS } from "../constants.js";
import { NavIcon } from "./icons.jsx";
import { PageHeader, PageFooterNav } from "./ui.jsx";
import bibaplayIconUrl from "../assets/brand/bibaplay.svg";
import predictIconUrl from "../assets/brand/predict.svg";
import { CoinFaceDisc } from "./CoinFlipScreen.jsx";
import { SpinWheelDisc } from "./SpinWheelScreen.jsx";
import { DiceMiniDisc } from "./DiceRollScreen.jsx";
import { NumberBallMini } from "./NumberDrawScreen.jsx";

export function BibaPlayHubScreen({ onBack, onSelectPredict, onSelectCoin, onSelectWheel, onSelectDice, onSelectNumbers }) {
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

      <button
        onClick={onSelectPredict}
        style={{
          display: "flex",
          alignItems: "center",
          gap: "12px",
          background: COLORS.surface,
          border: `2px solid ${COLORS.paperAlt}`,
          borderRadius: "12px",
          padding: "16px",
          marginBottom: "12px",
          cursor: "pointer",
          textAlign: "left",
        }}
      >
        <img src={predictIconUrl} alt="" style={{ width: "24px", height: "24px", display: "block" }} />
        <div>
          <div style={{ fontSize: "14.5px", fontWeight: 700, color: COLORS.ink }}>Predict</div>
          <div style={{ fontSize: "12px", color: COLORS.inkSoft }}>Pronostics sportifs entre amis, sans argent réel</div>
        </div>
      </button>

      <button
        onClick={onSelectCoin}
        style={{
          display: "flex",
          alignItems: "center",
          gap: "12px",
          background: COLORS.surface,
          border: `2px solid ${COLORS.paperAlt}`,
          borderRadius: "12px",
          padding: "16px",
          marginBottom: "12px",
          cursor: "pointer",
          textAlign: "left",
        }}
      >
        <CoinFaceDisc side="face" size={24} />
        <div>
          <div style={{ fontSize: "14.5px", fontWeight: 700, color: COLORS.ink }}>The Coin Flip</div>
          <div style={{ fontSize: "12px", color: COLORS.inkSoft }}>Lance une pièce, le hasard décide</div>
        </div>
      </button>

      <button
        onClick={onSelectWheel}
        style={{
          display: "flex",
          alignItems: "center",
          gap: "12px",
          background: COLORS.surface,
          border: `2px solid ${COLORS.paperAlt}`,
          borderRadius: "12px",
          padding: "16px",
          marginBottom: "12px",
          cursor: "pointer",
          textAlign: "left",
        }}
      >
        <SpinWheelDisc size={24} />
        <div>
          <div style={{ fontSize: "14.5px", fontWeight: 700, color: COLORS.ink }}>The Lucky Spin</div>
          <div style={{ fontSize: "12px", color: COLORS.inkSoft }}>La flèche ou la bouteille choisit au hasard</div>
        </div>
      </button>

      <button
        onClick={onSelectDice}
        style={{
          display: "flex",
          alignItems: "center",
          gap: "12px",
          background: COLORS.surface,
          border: `2px solid ${COLORS.paperAlt}`,
          borderRadius: "12px",
          padding: "16px",
          marginBottom: "12px",
          cursor: "pointer",
          textAlign: "left",
        }}
      >
        <DiceMiniDisc size={24} />
        <div>
          <div style={{ fontSize: "14.5px", fontWeight: 700, color: COLORS.ink }}>The Dice Roll</div>
          <div style={{ fontSize: "12px", color: COLORS.inkSoft }}>Lance jusqu'à 9 dés, le total s'affiche</div>
        </div>
      </button>

      <button
        onClick={onSelectNumbers}
        style={{
          display: "flex",
          alignItems: "center",
          gap: "12px",
          background: COLORS.surface,
          border: `2px solid ${COLORS.paperAlt}`,
          borderRadius: "12px",
          padding: "16px",
          marginBottom: "12px",
          cursor: "pointer",
          textAlign: "left",
        }}
      >
        <NumberBallMini size={24} />
        <div>
          <div style={{ fontSize: "14.5px", fontWeight: 700, color: COLORS.ink }}>The Number Draw</div>
          <div style={{ fontSize: "12px", color: COLORS.inkSoft }}>Tire jusqu'à 9 numéros au hasard</div>
        </div>
      </button>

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
