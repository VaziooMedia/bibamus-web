// ============================================================
// BibaPlay — la page d'accueil de la plateforme de jeux Bibamus.
// Predict (pronostics sportifs) est le premier jeu ; d'autres
// arriveront plus tard, chacun avec sa propre fiche ici.
// ============================================================
import React from "react";
import { COLORS } from "../constants.js";
import { PageHeader, PageFooterNav } from "./ui.jsx";
import { FeatureTitle } from "./FeatureTitle.jsx";
import predictIconUrl from "../assets/brand/predict.svg";
import { CoinFaceDisc } from "./CoinFlipScreen.jsx";
import { SpinWheelDisc } from "./SpinWheelScreen.jsx";
import { DiceMiniDisc } from "./DiceRollScreen.jsx";
import { NumberBallMini } from "./NumberDrawScreen.jsx";
import { FortuneWheelDisc } from "./FortuneWheelScreen.jsx";
import { CheckersDisc } from "./CheckersScreen.jsx";
import { NoxDisc, NoxName } from "./BibaNoxScreen.jsx";
import { BarLifeDisc, BarLifeName } from "./BarLifeScreen.jsx";
import { WalletCard } from "./WalletScreen.jsx";
import { usePlayGames, PLAY_GAME_NAMES } from "../data/playGames.js";

export function BibaPlayHubScreen({ onBack, onSelectPredict, onSelectCoin, onSelectWheel, onSelectDice, onSelectNumbers, onSelectFortune, onSelectCheckers, onSelectNox, onSelectBarLife, onSelectWallet }) {
  // État de chaque jeu (Actif / Grisé / Masqué), leur ordre, leur nom et leur texte explicatif, réglés depuis la plateforme de gestion (Fonctionnalités → BibaPlay) pour tous les pays :
  // le dernier état connu de cet appareil s'affiche tout de suite, puis la lecture le met à jour ; si elle échoue, rien ne change (et sans rien d'enregistré, c'est l'état d'origine).
  const playGames = usePlayGames(0); // 0 : la liste relit la table à chacune de ses ouvertures
  const gameCards = {
    predict: { name: PLAY_GAME_NAMES.predict, subtitle: "Pronostics sportifs entre amis, sans argent réel", icon: <img src={predictIconUrl} alt="" style={{ width: "24px", height: "24px", display: "block" }} />, onClick: onSelectPredict },
    coin: { name: PLAY_GAME_NAMES.coin, subtitle: "Lance une pièce, le hasard décide", icon: <CoinFaceDisc side="face" size={24} />, onClick: onSelectCoin },
    spin: { name: PLAY_GAME_NAMES.spin, subtitle: "La flèche ou la bouteille choisit au hasard", icon: <SpinWheelDisc size={24} />, onClick: onSelectWheel },
    dice: { name: PLAY_GAME_NAMES.dice, subtitle: "Lance jusqu'à 9 dés, le total s'affiche", icon: <DiceMiniDisc size={24} />, onClick: onSelectDice },
    numbers: { name: PLAY_GAME_NAMES.numbers, subtitle: "Tire jusqu'à 9 numéros au hasard", icon: <NumberBallMini size={24} />, onClick: onSelectNumbers },
    fortune: { name: PLAY_GAME_NAMES.fortune, subtitle: "Choisis un thème, la roue décide", icon: <FortuneWheelDisc size={24} />, onClick: onSelectFortune },
    checkers: { name: PLAY_GAME_NAMES.checkers, subtitle: "Jeu de dames, à deux ou contre BibAI", icon: <CheckersDisc size={24} />, onClick: onSelectCheckers },
    nox: { name: <NoxName />, subtitle: "Tiens ton bar, soirée après soirée", icon: <NoxDisc size={24} />, onClick: onSelectNox },
    barLife: { name: <BarLifeName />, subtitle: "Fais grandir ton bar, jour après jour", icon: <BarLifeDisc size={24} />, onClick: onSelectBarLife },
  };
  const games = playGames.order.filter((k) => playGames.status[k] !== "hidden").map((k) => ({ key: k, ...gameCards[k] }));
  return (
    <div style={{ padding: "8px 20px 28px", display: "flex", flexDirection: "column", flex: 1 }}>
      <PageHeader onBack={onBack} />
      <FeatureTitle icon="play-pause" iconSize={26} motif="playPause">
        Biba<span style={{ color: COLORS.amber }}>Play</span>
      </FeatureTitle>
      <p style={{ fontSize: "13px", color: COLORS.inkSoft, margin: "0 0 22px" }}>Jeux et défis autour d'un verre, entre amis.</p>

      {/* Le portefeuille de Fizz : fixe en haut (Mehdi, 2026-12-31, 18:55), hors de la liste triable. */}
      <WalletCard onOpen={onSelectWallet} />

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

      <PageFooterNav onBack={onBack} />
    </div>
  );
}
