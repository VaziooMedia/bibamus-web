// ============================================================
// BibaPlay — la page d'accueil de la plateforme de jeux Bibamus.
// Predict (pronostics sportifs) est le premier jeu ; d'autres
// arriveront plus tard, chacun avec sa propre fiche ici.
// ============================================================
import React, { useState, useEffect } from "react";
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
import { DartDisc, DartName } from "./DartPlay.jsx";
import { PoolDisc, PoolName } from "./PoolPlay.jsx";
import { PinballDisc, PinballName } from "./PinballPlay.jsx";
import { QuestIcon, QuestName } from "./QuestScreen.jsx";
import { WalletCard } from "./WalletScreen.jsx";
import { usePlayGames, PLAY_GAME_NAMES } from "../data/playGames.js";
import { PillTabs } from "./PillTabs.jsx";
import { myCheckersGames } from "../data/checkersGames.js";
import { myDartsGames } from "../data/dartsGames.js";
import { myPoolGames } from "../data/poolGames.js";
import { myPinballGames } from "../data/pinballGames.js";

// Le cadre vert fluo qui tourne autour du bloc d'un jeu dont une partie n'est pas finie : une couche qui dépasse de 3 px derrière le bloc, découpée en rectangle arrondi, dans laquelle un grand carré à dégradé conique tourne (comète : queue pâle, tête vive).
// Avec « réduire les animations » : un cadre fixe, uni.
function RotatingFrame() {
  return (
    <>
      <style>{`
        @keyframes bxFrameSpin { from { transform: translate(-50%, -50%) rotate(0deg); } to { transform: translate(-50%, -50%) rotate(360deg); } }
        @media (prefers-reduced-motion: reduce) { [data-rotating-frame-spin] { animation: none !important; background: ${COLORS.amber} !important; } }
      `}</style>
      <div data-rotating-frame aria-hidden="true" style={{ position: "absolute", top: "-3px", right: "-3px", bottom: "-3px", left: "-3px", borderRadius: "15px", overflow: "hidden", pointerEvents: "none" }}>
        <div
          data-rotating-frame-spin
          style={{
            position: "absolute",
            top: "50%",
            left: "50%",
            width: "160%",
            height: 0,
            paddingTop: "160%",
            transform: "translate(-50%, -50%)",
            background: `conic-gradient(from 0deg, ${COLORS.amber}4D 0%, ${COLORS.amber}4D 35%, ${COLORS.amber} 100%)`,
            animation: "bxFrameSpin 3.2s linear infinite",
          }}
        />
      </div>
    </>
  );
}

// L'onglet ouvert la dernière fois (gardé tant que l'app reste ouverte : en revenant d'un jeu, on retrouve l'onglet où on était ; au lancement de l'app, c'est le premier).
let lastGroup = null;

// Les jeux qui se jouent en ligne, et la lecture de mes parties pas finies.
const ONLINE_GAMES = { checkers: myCheckersGames, darts: myDartsGames, pool: myPoolGames, pinball: myPinballGames };

export function BibaPlayHubScreen({ onBack, onSelectPredict, onSelectCoin, onSelectWheel, onSelectDice, onSelectNumbers, onSelectFortune, onSelectCheckers, onSelectNox, onSelectBarLife, onSelectQuest, onSelectDarts, onSelectPool, onSelectPinball, onSelectWallet }) {
  // État de chaque jeu (Actif / Grisé / Masqué), leur ordre, leur nom et leur texte explicatif, réglés depuis la plateforme de gestion (Fonctionnalités → BibaPlay) pour tous les pays :
  // le dernier état connu de cet appareil s'affiche tout de suite, puis la lecture le met à jour ; si elle échoue, rien ne change (et sans rien d'enregistré, c'est l'état d'origine).
  const playGames = usePlayGames(0); // 0 : la liste relit la table à chacune de ses ouvertures
  // Une partie en ligne pas finie (en attente d'un adversaire ou en cours), aux dames, à Dart Fever, à The Pool Game ou à The Pinball Game : le bloc du jeu est entouré d'un cadre vert fluo qui tourne (Mehdi, 2026-12-31 19:40). Une erreur de lecture (pas connecté, réseau) = pas de cadre.
  const [inProgress, setInProgress] = useState({});
  const watched = Object.keys(ONLINE_GAMES).filter((k) => playGames.status[k] === "active").join(",");
  useEffect(() => {
    setInProgress({});
    if (!watched) return undefined;
    let alive = true;
    const check = () => watched.split(",").forEach(async (k) => {
      const res = await ONLINE_GAMES[k]();
      if (alive) setInProgress((v) => ({ ...v, [k]: !res.error && (res.games || []).length > 0 }));
    });
    check();
    const onVisible = () => {
      if (document.visibilityState === "visible") check();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      alive = false;
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [watched]);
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
    quest: { name: <QuestName />, subtitle: "Découvre des lieux, allume tes communes", icon: <QuestIcon size={24} />, onClick: onSelectQuest },
    darts: { name: <DartName />, subtitle: "301, 501, Cricket, Around the World", icon: <DartDisc size={24} />, onClick: onSelectDarts },
    pool: { name: <PoolName />, subtitle: "Billard, à deux ou contre BibAI", icon: <PoolDisc size={24} />, onClick: onSelectPool },
    pinball: { name: <PinballName />, subtitle: "Flipper, seul, à deux ou en ligne", icon: <PinballDisc size={24} />, onClick: onSelectPinball },
  };
  const games = playGames.order.filter((k) => playGames.status[k] !== "hidden").map((k) => ({ key: k, ...gameCards[k] }));
  // Les onglets : les catégories réglées dans la Gestion (au départ « Bibamus », « Hasard », « Classiques »), puis « Autres » (les jeux sans catégorie). Seuls ceux qui ont au moins un jeu visible existent ;
  // avec un seul onglet, la rangée n'est pas montrée. Les jeux d'un onglet gardent l'ordre de la Gestion.
  const [group, setGroup] = useState(lastGroup);
  const groups = playGames.groups.filter((g) => games.some((x) => playGames.groupOf[x.key] === g.key));
  const activeGroup = groups.some((g) => g.key === group) ? group : groups.length ? groups[0].key : null;
  const chooseGroup = (key) => {
    lastGroup = key;
    setGroup(key);
  };
  const shownGames = groups.length > 1 ? games.filter((x) => playGames.groupOf[x.key] === activeGroup) : games;
  // Une partie en cours dans un autre onglet : un petit rond vert fluo sur la pastille de son onglet (le cadre qui tourne ne se voit que dans son propre onglet).
  const busyGroups = Object.keys(inProgress).filter((k) => inProgress[k]).map((k) => playGames.groupOf[k]);
  const tabs = groups.map((g) => ({
    key: g.key,
    label: g.label,
    badge: busyGroups.includes(g.key) && activeGroup !== g.key ? (
      <span data-in-progress-dot style={{ position: "absolute", top: "-4px", right: "4px", width: "11px", height: "11px", borderRadius: "50%", background: COLORS.amber, border: `2px solid ${COLORS.paper}` }} />
    ) : null,
  }));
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
      {groups.length > 1 && (
        <div data-game-tabs>
          <PillTabs tabs={tabs} active={activeGroup} onChange={chooseGroup} />
        </div>
      )}
      {shownGames.map((g) => {
        const live = playGames.status[g.key] === "active";
        const framed = live && !!inProgress[g.key];
        return (
          <div key={g.key} data-game-card={g.key} data-live={live ? "1" : "0"} data-in-progress={framed ? "1" : undefined} style={{ position: "relative", marginBottom: "12px" }}>
            {framed && <RotatingFrame />}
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
                position: "relative", // au-dessus du cadre qui tourne derrière lui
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
