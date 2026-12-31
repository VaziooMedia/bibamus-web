// ============================================================
// The Checkers Game (BibaPlay) : le jeu de dames (internationales, 10 × 10), à deux sur le même téléphone, contre l'ordinateur ou en ligne (deux téléphones, avec un code).
// Les règles sont dans checkers.js (calcul pur, testé), l'ordinateur dans checkersAI.js. Ici : le choix du mode, le niveau et le camp contre l'ordinateur, le damier,
// les toucher, les petits boutons, les réglages, la partie gardée sur l'appareil (une partie à deux et une partie contre l'ordinateur, chacune la sienne).
// En ligne : les écrans d'avant la partie (créer, rejoindre, salle de réglage commune) sont dans CheckersOnline.jsx, les données dans data/checkersGames.js ; le damier ci-dessous sert aussi la partie en ligne (mode « online »).
//
// Jouer : on touche une pièce (ses coups possibles s'allument), puis la case où elle va. Pour une rafle (plusieurs prises d'affilée), on touche les cases
// l'une après l'autre : le coup n'est joué que quand la rafle est complète, les pièces déjà sautées sont assombries, elles disparaissent à la fin.
// Pour revenir en arrière en cours de rafle : toucher la case de départ (le cercle pointillé).
// Réglages (bouton « Réglages ») : la couleur des pièces de chaque joueur (blanc, noir, vert fluo, rose fluo), les cases de jeu, les règles (prise obligatoire, mode suicide « qui perd gagne », retour en arrière), le bruitage et les nulles automatiques.
// ============================================================
import React, { useMemo, useState, useEffect, useRef } from "react";
import { COLORS } from "../constants.js";
import { PageHeader, PageFooterNav } from "./ui.jsx";
import { NavIcon } from "./icons.jsx";
import { askConfirm } from "./ConfirmDialog.jsx";
import { CheckersOnline, OnlineGamesList } from "./CheckersOnline.jsx";
import { NAVY, CheckersDisc, SectionTitle, RoundButton, Switch, GameTitle } from "./CheckersParts.jsx";
import { thinkMove } from "../checkersAIClient.js";
import { unlockSound, playSound } from "../checkersSound.js";
import { acceptsDraw, LEVELS, LEVEL_NAMES } from "../checkersAI.js";
import {
  WHITE,
  BLACK,
  SIZE,
  rowOf,
  colOf,
  isDark,
  newGame,
  initialBoard,
  legalMoves,
  playMove,
  endGame,
  drawReason,
  countPieces,
  nextSteps,
  completedMove,
  movesStartingWith,
} from "../checkers.js";

// Ces petits composants, partagés avec les écrans du jeu en ligne, sont dans CheckersParts.jsx ; les deux premiers sont aussi utilisés ailleurs dans l'app.
export { CheckersDisc, RoundButton };
const START_PIECES = countPieces(initialBoard(), WHITE).total; // les pièces de chaque joueur au départ (20) : le « /20 » de « 18/20 »
const STORAGE_KEYS = { local: "bibamus.checkers.v1", cpu: "bibamus.checkers.cpu.v1" }; // la partie en cours, à deux (local) ou contre l'ordinateur (cpu)
const SETTINGS_KEY = "bibamus.checkers.settings.v1"; // les réglages (restent d'une partie à l'autre)
const CPU_SETUP_KEY = "bibamus.checkers.cpu.setup.v1"; // le niveau et le camp choisis la dernière fois contre l'ordinateur
const CPU_NAME = "BibAI"; // le nom de l'ordinateur (dans les textes en couleur, les lettres « AI » sont en vert fluo : voir BibAI)

// Le joueur 1 (il commence, ses pièces montent depuis le bas du damier) est le camp WHITE du moteur, le joueur 2 est BLACK ; la couleur de leurs pièces se choisit dans les réglages.
// Le nom d'un joueur est « Joueur 1 » ou « Joueur 2 » (en ligne : le nom des deux Bibax, voir `online`). Le nom d'une couleur ne sert qu'aux libellés d'accessibilité.
const PIECE_COLORS = {
  ivory: { name: "Blancs", text: "#F2F2E8", fill: "radial-gradient(circle at 38% 32%, #FFFFFF 0%, #F2F2E8 55%, #CFCFC2 100%)", rim: "#9AA0A8", edge: "#E7E7DC", crown: COLORS.amber },
  navy: { name: "Noirs", text: "#7C8FAB", fill: "radial-gradient(circle at 38% 32%, #2A3C52 0%, #0A121C 62%, #05090F 100%)", rim: "#5C6F88", edge: "#1B2A3C", crown: COLORS.amber },
  green: { name: "Verts", text: "#39FF66", fill: "radial-gradient(circle at 38% 32%, #9CFFB4 0%, #39FF66 55%, #1FC24A 100%)", rim: "#17A03D", edge: "#6BFF8F", crown: NAVY },
  pink: { name: "Roses", text: "#EF007C", fill: "radial-gradient(circle at 38% 32%, #FF6AB0 0%, #EF007C 58%, #A8005A 100%)", rim: "#8C004B", edge: "#FF4FA6", crown: "#FFFFFF" },
};
const COLOR_KEYS = ["ivory", "navy", "green", "pink"];
const DEFAULT_SETTINGS = { first: "green", second: "pink", mine: "green", theirs: "pink", repetition: true, kings: true, drag: true, hints: true, last: true, mandatory: true, suicide: false, undo: true, sound: true, cells: "blue" }; // drag : glisser les pièces (en plus de les toucher), réglable ; hints : entourer en vert les pièces qui peuvent prendre ; last : colorer les deux cases du dernier coup (départ et arrivée) ; mandatory : la prise est obligatoire (éteint : facultative) ; suicide : « qui perd gagne » (celui qui n'a plus de pièce ou ne peut plus jouer gagne) ; undo : le bouton « Annuler » est permis ; sound : le bruitage ; cells : les cases où l'on joue, « blue » (bleues) ou « black » (noires)
const BOARD_BLUE = "#33557D"; // le bleu du damier
const LAST_ON_BLUE = "#2E9E5F"; // les deux cases du dernier coup quand on joue sur les cases bleues : un vert qui se voit (l'ancien vert sourd #2B5A5E ne ressortait presque pas sur le bleu)
const LAST_ON_BLACK = "#2563EB"; // idem sur les cases noires : un bleu franc (l'ancien vert sourd y ressemblait trop à du gris ; le vert franc essayé ensuite a été remplacé par ce bleu à la demande de Mehdi)
const BOARD_BLACK = "#0F1C2E"; // le noir du damier (réglage « Cases de jeu » : on joue sur l'une des deux couleurs, l'autre est celle des cases où l'on ne joue pas)

// Le coup de l'adversaire (BibAI, plus tard un joueur en ligne) se montre lentement : la pièce se soulève, glisse d'atterrissage en atterrissage, puis se repose. Les pièces prises s'effacent au passage.
const LIFT_MS = 140; // la pièce se soulève avant de bouger
const MOVE_MS = 460; // elle glisse jusqu'à son atterrissage
const LEG_MS = 660; // le temps de tout le trajet d'un atterrissage (soulever, glisser, un court arrêt) avant le suivant
const DRAG_LIFT = 8; // au doigt, la pièce traînée est montrée un peu au-dessus (en % du damier) pour que le doigt ne la cache pas

function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const d = JSON.parse(raw) || {};
    const first = COLOR_KEYS.includes(d.first) ? d.first : DEFAULT_SETTINGS.first;
    let second = COLOR_KEYS.includes(d.second) ? d.second : DEFAULT_SETTINGS.second;
    if (second === first) second = COLOR_KEYS.find((k) => k !== first);
    const mine = COLOR_KEYS.includes(d.mine) ? d.mine : DEFAULT_SETTINGS.mine; // en ligne, les couleurs se règlent par joueur (mes pions, ceux de l'adversaire), pas par camp : mes pions gardent leur couleur d'une partie à l'autre
    let theirs = COLOR_KEYS.includes(d.theirs) ? d.theirs : DEFAULT_SETTINGS.theirs;
    if (theirs === mine) theirs = COLOR_KEYS.find((k) => k !== mine);
    return { first, second, mine, theirs, repetition: d.repetition !== false, kings: d.kings !== false, drag: d.drag !== false, hints: d.hints !== false, last: d.last !== false, mandatory: d.mandatory !== false, suicide: d.suicide === true, undo: d.undo !== false, sound: d.sound !== false, cells: d.cells === "black" ? "black" : "blue" };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

const REASONS = {
  blocked: (winner, name, cpu, suicide) => (suicide ? `${name(winner)} ne peut plus jouer : qui perd gagne` : `${name(-winner)} ne peut plus jouer`),
  agreement: (winner, name, cpu) => (cpu ? `${CPU_NAME} accepte la nulle` : "Les joueurs sont d'accord"),
  repetition: () => "Même position trois fois",
  kings: () => "25 coups de dames sans prise",
  resign: (winner, name) => `${name(-winner)} abandonne`,
};

// Un pion (pièce 1 ou -1) qui s'arrête sur `to` devient-il dame ?
function promotesAt(piece, to) {
  return (piece === WHITE && rowOf(to) === 0) || (piece === BLACK && rowOf(to) === SIZE - 1);
}

// ---------------------------------------------------------------- En ligne : ce que le serveur garde, traduit pour le moteur
const AUTO_REASONS = ["blocked", "repetition", "kings"]; // les fins que les deux téléphones constatent eux-mêmes sur le damier (le serveur n'en garde que le résultat)

// Le Joueur 1 (WHITE, il commence) est l'hôte si le tirage l'a désigné, sinon l'invité. `mine` : mon camp ; `host` : le camp de l'hôte.
function onlineSides(view) {
  const host = view.host_first ? WHITE : BLACK;
  return { host, mine: view.me === "host" ? host : -host };
}

// La fin décidée par les joueurs (nulle d'un commun accord, abandon) en `end` du moteur ; les fins constatées se déduisent de la position.
function onlineEnd(ending) {
  if (!ending) return null;
  if (ending.reason === "agreement") return { reason: "agreement" };
  if (ending.reason === "resign" && (ending.loser === WHITE || ending.loser === BLACK)) return { reason: "resign", loser: ending.loser };
  return null;
}

// Les règles choisies ensemble dans la salle de réglage, au format des réglages du damier.
function onlineRules(r) {
  return { mandatory: r.mandatory !== false, suicide: r.suicide === true, repetition: r.repetition !== false, kings: r.kings !== false };
}

// ---------------------------------------------------------------- La partie, rejouée depuis la liste des coups (cases d'arrivée de chaque coup)
// `moves` : un tableau de chemins ([départ, atterrissage, …]). `end` : null | { reason: "agreement" | "resign", loser? } (fin décidée par les joueurs ; `loser` : le camp qui abandonne, quand ce n'est pas celui dont c'est le tour).
// Les pièces gardent leur identité (`ids`, la case de départ de chaque pièce) pour que le déplacement soit animé.
function replay(moves, end, suicide = false) {
  let game = newGame({ suicide });
  const ids = new Array(SIZE * SIZE).fill(null);
  game.board.forEach((p, sq) => {
    if (p) ids[sq] = sq;
  });
  for (const path of moves) {
    const move = completedMove(legalMoves(game.board, game.turn, { mandatory: false }), path); // le plus large : un coup joué quand la prise était facultative reste valable si le réglage change ensuite
    if (!move) break; // une sauvegarde abîmée : on s'arrête là
    const from = move.path[0];
    const to = move.path[move.path.length - 1];
    ids[to] = ids[from];
    ids[from] = null;
    move.captured.forEach((sq) => {
      ids[sq] = null;
    });
    game = playMove(game, move);
  }
  if (end && !game.result) game = end.reason === "resign" && end.loser ? { ...game, result: { winner: -end.loser, reason: "resign" } } : endGame(game, end.reason);
  return { game, ids };
}

function loadSaved(mode) {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS[mode]);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || !Array.isArray(data.moves)) return null;
    const moves = data.moves.filter((p) => Array.isArray(p) && p.every((n) => Number.isInteger(n)));
    const end = data.end && (data.end.reason === "agreement" || data.end.reason === "resign") ? { reason: data.end.reason, ...(data.end.loser === WHITE || data.end.loser === BLACK ? { loser: data.end.loser } : null) } : null;
    const saved = { moves, end, flipped: !!data.flipped };
    if (mode === "cpu") {
      if (!LEVELS.includes(data.level) || (data.side !== WHITE && data.side !== BLACK)) return null;
      saved.level = data.level;
      saved.side = data.side;
    }
    return saved;
  } catch {
    return null;
  }
}

// Le niveau et le camp choisis la dernière fois (Moyen, et Joueur 1 qui commence, la première fois).
function loadCpuSetup() {
  const fallback = { level: "medium", side: WHITE };
  try {
    const d = JSON.parse(localStorage.getItem(CPU_SETUP_KEY));
    if (!d) return fallback;
    return { level: LEVELS.includes(d.level) ? d.level : fallback.level, side: d.side === BLACK ? BLACK : WHITE };
  } catch {
    return fallback;
  }
}

// Y a-t-il une partie contre l'ordinateur commencée et pas finie ? (Alors « Contre l'ordinateur » la reprend, sinon il demande le niveau et le camp.)
function cpuGameInProgress() {
  const saved = loadSaved("cpu");
  if (!saved) return false;
  const settings = loadSettings();
  const { game } = replay(saved.moves, saved.end, settings.suicide);
  return !(game.result || drawReason(game, settings));
}

// ---------------------------------------------------------------- Dessins

// Une pièce (pion ou dame) : un disque avec un anneau ; la dame porte la couronne de l'app.
function Piece({ color, king, size }) {
  const s = PIECE_COLORS[color];
  return (
    <span
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        width: size,
        height: size,
        borderRadius: "50%",
        background: s.fill,
        boxShadow: `0 1px 2px rgba(0,0,0,0.55), inset 0 0 0 1.5px ${s.rim}, inset 0 0 0 4px ${s.edge}`,
        boxSizing: "border-box",
      }}
    >
      {king && <NavIcon name="crown" size={typeof size === "number" ? Math.round(size * 0.52) : "52%"} color={s.crown} filled />}
    </span>
  );
}

// Le nom de l'ordinateur dans un texte : « Bib » puis « AI » en vert fluo.
function BibAI() {
  return (
    <>
      Bib<span style={{ color: COLORS.amber }}>AI</span>
    </>
  );
}

// Le message pendant que BibAI calcule : « BibAI est en train de jouer » suivi de trois points vert fluo qui s'allument l'un après l'autre, les lettres « AI » (vert fluo) qui pulsent doucement.
// Sans animation si l'appareil demande de réduire les mouvements.
function BibAIPlaying() {
  return (
    <>
      <style>{`
        @keyframes bibaiDot { 0%, 70%, 100% { opacity: 0.2; } 30% { opacity: 1; } }
        @keyframes bibaiPulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.35; } }
        @media (prefers-reduced-motion: reduce) { [data-bibai-dot], [data-bibai-pulse] { animation: none !important; } }
      `}</style>
      Bib
      <span data-bibai-pulse style={{ color: COLORS.amber, animationName: "bibaiPulse", animationDuration: "1.2s", animationTimingFunction: "ease-in-out", animationIterationCount: "infinite" }}>AI</span> est en train de jouer
      {[0, 1, 2].map((i) => (
        <span key={i} data-bibai-dot style={{ color: COLORS.amber, animationName: "bibaiDot", animationDuration: "1.2s", animationTimingFunction: "ease-in-out", animationIterationCount: "infinite", animationDelay: `${i * 0.2}s`, animationFillMode: "backwards" }}>.</span>
      ))}
    </>
  );
}

// La bande d'un camp (au-dessus ou en dessous du damier) : un petit pion, son nom, son nombre de pièces ; quand c'est son tour, le nom prend la couleur de ses pièces et un petit bonhomme de profil (l'icône `user` de l'app) apparaît juste après.
function SideStrip({ side, color, name, count, turn, over, place }) {
  const active = turn === side && !over;
  return (
    <div
      data-side-strip={side === WHITE ? "first" : "second"}
      data-active={active ? "1" : "0"}
      style={{ display: "flex", alignItems: "center", gap: "8px", height: "34px", margin: place === "top" ? "0 0 6px" : "6px 0 0", color: active ? PIECE_COLORS[color].text : COLORS.inkSoft, fontSize: "17px", fontWeight: 700, fontFamily: "'Urbanist', sans-serif" }}
    >
      <span style={{ display: "flex", flexShrink: 0 }}>
        <Piece color={color} king={false} size={20} />
      </span>
      <span data-side-name style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{name}</span>
      {active && (
        <span data-turn-mark aria-hidden="true" style={{ display: "flex", flexShrink: 0 }}>
          <NavIcon name="user" size={16} color={PIECE_COLORS[color].text} />
        </span>
      )}
      <span data-side-count style={{ marginLeft: "auto", fontWeight: 600, color: PIECE_COLORS[color].text, flexShrink: 0 }}>{`${count}/${START_PIECES}`}</span>
    </div>
  );
}

// La feuille « Réglages » : posée en bas de l'écran (le damier reste visible au-dessus : on voit les couleurs changer).
function SettingsSheet({ settings, names, onColor, onToggle, onCells, onClose, cpuLevel, onLevel, online }) {
  const row = { display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", minHeight: "44px" };
  const label = { fontSize: "13.5px", fontWeight: 600, color: COLORS.ink };
  const sectionMargin = "22px 0 10px"; // plus d'air au-dessus d'un titre qu'entre le titre et son contenu : le titre reste groupé avec ce qu'il annonce
  const picker = (which, who) => (
    <div style={row}>
      <span style={{ ...label, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{who}</span>
      <div style={{ display: "flex", gap: "12px", flexShrink: 0 }}>
        {COLOR_KEYS.map((k) => {
          const selected = settings[which] === k;
          return (
            <button
              key={k}
              type="button"
              data-checkers-color={`${which}:${k}`}
              aria-label={`${who} : ${PIECE_COLORS[k].name}`}
              aria-pressed={selected}
              onClick={() => onColor(which, k)}
              style={{ width: "32px", height: "32px", padding: 0, border: "none", borderRadius: "50%", background: "none", cursor: "pointer", boxShadow: selected ? `0 0 0 2px ${COLORS.surface}, 0 0 0 4px ${COLORS.amber}` : "none", flexShrink: 0 }}
            >
              <Piece color={k} king={false} size={32} />
            </button>
          );
        })}
      </div>
    </div>
  );
  return (
    <div
      role="dialog"
      aria-label="Réglages"
      data-checkers-settings
      style={{ position: "fixed", left: 0, right: 0, bottom: 0, margin: "0 auto", width: "100%", maxWidth: "430px", boxSizing: "border-box", background: COLORS.surface, borderRadius: "16px 16px 0 0", boxShadow: "0 -8px 28px rgba(0,0,0,0.5)", padding: "16px 20px calc(18px + env(safe-area-inset-bottom, 0px))", zIndex: 60, maxHeight: "min(calc(100dvh - 48px), 650px)", overflowY: "auto" }}
    >
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "2px" }}>
        <h2 style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "17px", color: COLORS.ink, margin: 0, display: "flex", alignItems: "center", gap: "10px" }}>
          <span style={{ width: "4px", height: "18px", background: COLORS.amber, borderRadius: "2px", display: "inline-block" }} />
          Réglages
        </h2>
        <button type="button" data-checkers-settings-close aria-label="Fermer les réglages" title="Fermer" onClick={onClose} style={{ background: "none", border: "none", padding: "6px", cursor: "pointer", display: "flex" }}>
          <NavIcon name="x" size={20} color={COLORS.inkSoft} />
        </button>
      </div>
      {cpuLevel && (
        <>
          <SectionTitle margin={sectionMargin}>Niveau</SectionTitle>
          <PillGroup count={LEVELS.length}>
            {LEVELS.map((k) => (
              <Pill key={k} dataKey={`level:${k}`} selected={cpuLevel === k} onClick={() => onLevel(k)}>
                {LEVEL_NAMES[k]}
              </Pill>
            ))}
          </PillGroup>
        </>
      )}
      <SectionTitle margin={sectionMargin}>Visuel</SectionTitle>
      {online ? picker("mine", "Mes pions") : picker("first", names.first)}
      {online ? picker("theirs", "Pions de l'adversaire") : picker("second", names.second)}
      <div style={row}>
        <span style={label}>Cases de jeu</span>
        <div style={{ display: "flex", gap: "12px", flexShrink: 0 }}>
          {[["blue", BOARD_BLUE, "bleues"], ["black", BOARD_BLACK, "noires"]].map(([k, color, word]) => {
            const selected = settings.cells === k;
            return (
              <button
                key={k}
                type="button"
                data-checkers-cells={k}
                aria-label={`Jouer sur les cases ${word}`}
                aria-pressed={selected}
                onClick={() => onCells(k)}
                style={{ width: "32px", height: "32px", padding: 0, boxSizing: "border-box", border: `1px solid ${COLORS.inkSoft}`, borderRadius: "8px", background: color, cursor: "pointer", boxShadow: selected ? `0 0 0 2px ${COLORS.surface}, 0 0 0 4px ${COLORS.amber}` : "none", flexShrink: 0 }}
              />
            );
          })}
        </div>
      </div>
      <SectionTitle margin={sectionMargin}>Partie</SectionTitle>
      <div style={row}>
        <span style={label}>Prise obligatoire</span>
        <Switch on={settings.mandatory} onClick={() => onToggle("mandatory")} locked={online} label="Prise obligatoire : on doit prendre quand c'est possible" />
      </div>
      {!online && (
        <div style={row}>
          <span style={label}>Annuler un coup</span>
          <Switch on={settings.undo} onClick={() => onToggle("undo")} label="Autoriser le bouton Annuler pour revenir en arrière" />
        </div>
      )}
      <div style={row}>
        <span style={label}>Mode suicide</span>
        <Switch on={settings.suicide} onClick={() => onToggle("suicide")} locked={online} label="Mode suicide : celui qui perd toutes ses pièces ou ne peut plus jouer gagne" />
      </div>
      <div style={row}>
        <span style={label}>Montrer le dernier coup</span>
        <Switch on={settings.last} onClick={() => onToggle("last")} label="Colorer les cases de départ et d'arrivée du dernier coup" />
      </div>
      <div style={row}>
        <span style={label}>Montrer les pions qui peuvent prendre</span>
        <Switch on={settings.hints} onClick={() => onToggle("hints")} label="Entourer en vert les pions qui peuvent prendre" />
      </div>
      <div style={row}>
        <span style={label}>Glisser les pions</span>
        <Switch on={settings.drag} onClick={() => onToggle("drag")} label="Glisser les pions d'une case à l'autre, en plus de les toucher" />
      </div>
      <div style={row}>
        <span style={label}>Bruitage</span>
        <Switch on={settings.sound} onClick={() => onToggle("sound")} label="Bruitage : petits sons de pose, de prise et de fin de partie" />
      </div>
      <SectionTitle margin={sectionMargin}>Nulle automatique</SectionTitle>
      <div style={row}>
        <span style={label}>Même position trois fois</span>
        <Switch on={settings.repetition} onClick={() => onToggle("repetition")} locked={online} label="Nulle si la même position revient trois fois" />
      </div>
      <div style={row}>
        <span style={label}>25 coups de dames sans prise</span>
        <Switch on={settings.kings} onClick={() => onToggle("kings")} locked={online} label="Nulle après 25 coups de dames sans prise" />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- L'écran

// `mode` : "local" (à deux sur le même téléphone) ou "cpu" (contre l'ordinateur : le niveau et le camp du joueur viennent de la partie gardée, que l'écran de réglage vient d'écrire).
// `onNewGame` : contre l'ordinateur, « Nouvelle partie » ramène au choix du niveau et du camp ; en ligne, à l'écran des parties en ligne.
// En ligne (`mode` "online") : `online` porte la partie du serveur (`view`) et les gestes qui lui parlent (play, refresh, offerDraw, answerDraw, resign, report, rematch, declineRematch) ; les règles sont celles choisies ensemble avant le départ.
function CheckersBoard({ mode, onBack, onNewGame, players, online }) {
  const isCpu = mode === "cpu";
  const isOnline = mode === "online";
  const saved = useMemo(() => (isOnline ? null : loadSaved(mode)), []);
  const sides = isOnline ? onlineSides(online.view) : null;
  const mySide = sides ? sides.mine : null;
  const [level, setLevel] = useState(saved && saved.level ? saved.level : "medium"); // le niveau de BibAI : choisi avant la partie, modifiable dans les Réglages
  const cpu = isCpu ? { level, side: saved ? saved.side : WHITE } : null;
  const humanSide = cpu ? cpu.side : null;
  const cpuSide = cpu ? -cpu.side : null;
  const [moves, setMoves] = useState(saved ? saved.moves : isOnline ? online.view.moves : []);
  const [localEnd, setEnd] = useState(saved ? saved.end : null);
  const end = isOnline ? onlineEnd(online.view.ending) : localEnd; // en ligne, la fin décidée vient du serveur
  const [flipped, setFlipped] = useState(saved ? saved.flipped : isOnline ? mySide === BLACK : false); // en ligne, mes pièces sont en bas
  const [ownSettings, setSettings] = useState(loadSettings);
  const rulesKey = isOnline ? JSON.stringify(online.view.rules) : "";
  const settings = useMemo(() => (isOnline ? { ...ownSettings, ...onlineRules(online.view.rules), undo: false } : ownSettings), [ownSettings, isOnline, rulesKey]); // en ligne, les règles de la partie remplacent celles des réglages (et « Annuler un coup » n'existe pas)
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [sel, setSel] = useState([]); // le chemin en cours : [case de la pièce, atterrissages déjà choisis…]
  const [hint, setHint] = useState("");
  const hintTimer = useRef(null);
  const boardRef = useRef(null);
  const dragRef = useRef(null); // le glissement en cours : { pointerId, pieceSq, startX, startY, moved, lift }
  const ignoreClickUntil = useRef(0); // juste après un glissement, le « clic » qui suit ne compte pas
  const [drag, setDrag] = useState(null); // la pièce qu'on traîne : { pieceSq, x, y } (son centre, en % du damier)
  const reduceMotion = useMemo(() => typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches, []);

  const [slowThink, setSlowThink] = useState(false); // l'ordinateur réfléchit depuis un moment : on le dit
  const { game, ids } = useMemo(() => replay(moves, end, settings.suicide), [moves, end, settings.suicide]); // (le mode suicide ne change pas les coups permis, seulement qui gagne)
  const gameRef = useRef(game);
  gameRef.current = game;
  const serverAuto = isOnline && online.view.ending && AUTO_REASONS.includes(online.view.ending.reason) ? { winner: online.view.ending.winner, reason: online.view.ending.reason } : null; // une fin constatée par l'autre téléphone, avant que le mien l'ait vue
  const result = game.result || drawReason(game, settings) || serverAuto; // la fin décidée ou constatée, sinon une nulle automatique si les réglages la veulent
  const over = !!result;
  const cpuTurn = isCpu && !over && game.turn === cpuSide; // c'est à l'ordinateur de jouer : l'écran n'accepte aucun geste du joueur
  const remoteTurn = isOnline && !over && game.turn !== mySide; // en ligne : c'est à l'autre joueur de jouer, l'écran n'accepte aucun geste non plus
  const waiting = cpuTurn || remoteTurn;
  const legal = useMemo(() => (over ? [] : legalMoves(game.board, game.turn, { mandatory: settings.mandatory })), [game, over, settings.mandatory]);
  const mustCapture = settings.mandatory && legal.length > 0 && legal[0].captured.length > 0; // la prise est obligatoire ET il y en a une
  const colorOf = isOnline ? { [mySide]: settings.mine, [-mySide]: settings.theirs } : { [WHITE]: settings.first, [BLACK]: settings.second }; // en ligne : mes pions et ceux de l'adversaire, quel que soit le camp tiré au sort
  // Le nom de chaque joueur : « Joueur 1 » et « Joueur 2 » (sur un même téléphone ; `players` ({ first, second }) peut y mettre d'autres noms).
  // Contre l'ordinateur, le joueur garde « Joueur 1 » ou « Joueur 2 » selon son camp et l'autre camp s'appelle « BibAI ».
  // En ligne, ce sont les noms des deux Bibax.
  const names = isOnline
    ? { first: sides.host === WHITE ? online.view.host_name : online.view.guest_name, second: sides.host === BLACK ? online.view.host_name : online.view.guest_name }
    : isCpu
      ? { first: humanSide === WHITE ? "Joueur 1" : CPU_NAME, second: humanSide === BLACK ? "Joueur 2" : CPU_NAME }
      : { first: (players && players.first) || "Joueur 1", second: (players && players.second) || "Joueur 2" };
  const nameOf = (side) => (side === WHITE ? names.first : names.second);
  const stripName = (side) => (isCpu && side === cpuSide ? `${CPU_NAME} (${LEVEL_NAMES[cpu.level]})` : nameOf(side)); // sur la bande, l'ordinateur dit son niveau

  // La partie reste sur l'appareil : on la retrouve en revenant sur l'écran. Les réglages aussi, à part.
  useEffect(() => {
    if (isOnline) return; // en ligne, la partie est sur le serveur
    try {
      localStorage.setItem(STORAGE_KEYS[mode], JSON.stringify(isCpu ? { moves, end, flipped, level: cpu.level, side: cpu.side } : { moves, end, flipped }));
    } catch {
      /* stockage indisponible : sans importance */
    }
  }, [moves, end, flipped, level]);
  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(ownSettings)); // (jamais les règles d'une partie en ligne : elles ne valent que pour elle)
    } catch {
      /* stockage indisponible : sans importance */
    }
  }, [ownSettings]);
  useEffect(() => () => clearTimeout(hintTimer.current), []);

  const say = (text) => {
    clearTimeout(hintTimer.current);
    setHint(text);
    if (text) hintTimer.current = setTimeout(() => setHint(""), 2600);
  };

  // Le bruitage (réglage « Bruitage ») : `beep` joue un son tout de suite, `later` un peu plus tard (promotion en dame, fin de partie) ; ces sons-là ne s'arrêtent qu'en quittant l'écran.
  const soundOn = useRef(settings.sound);
  soundOn.current = settings.sound;
  const soundTimers = useRef([]);
  const beep = (kind, opts) => {
    if (soundOn.current) playSound(kind, opts);
  };
  const later = (ms, kind) => {
    soundTimers.current.push(setTimeout(() => beep(kind), ms));
  };
  useEffect(() => () => soundTimers.current.forEach(clearTimeout), []);
  const wasOver = useRef(over); // la fin de partie sonne quand elle arrive pendant qu'on regarde, pas quand on rouvre une partie déjà finie
  useEffect(() => {
    if (over && !wasOver.current) later(450, "end");
    wasOver.current = over;
  }, [over]);

  // Le coup de l'adversaire (BibAI ou joueur en ligne) se montre lentement : la pièce se soulève, glisse d'atterrissage en atterrissage, puis le coup est joué pour de bon.
  // `len` : le nombre de coups quand il commence (si la partie a changé entre-temps, rien n'est ajouté) ; `timers` : ses minuteries, que l'appelant annule s'il faut tout arrêter.
  const showOpponentMove = (board, chosen, len, timers) => {
    const path = chosen.path;
    const play = (promotes) => {
      setSel([]);
      setMoves((list) => (list.length === len ? [...list, path] : list));
      if (promotes) later(reduceMotion ? 0 : 120, "king");
    };
    const kind = chosen.captured.length ? "capture" : "move";
    const promotes = promotesAt(board[path[0]], path[path.length - 1]);
    const slideS = reduceMotion ? 0 : MOVE_MS / 1000; // le pion glisse pendant son déplacement, puis le « toc » quand il se pose
    const startMs = reduceMotion ? 0 : LIFT_MS; // le glissement commence quand la pièce se soulève
    if (path.length <= 2 && reduceMotion) {
      beep(kind, { slide: 0 });
      play(promotes);
      return;
    }
    // Tout coup, même d'une seule case, se montre atterrissage après atterrissage avant d'être joué pour de bon.
    const legMs = reduceMotion ? 320 : LEG_MS;
    let shown = 2;
    setSel(path.slice(0, shown));
    timers.push(setTimeout(() => beep(kind, { slide: slideS }), startMs));
    const next = () => {
      if (shown < path.length) {
        shown++;
        setSel(path.slice(0, shown));
        timers.push(setTimeout(() => beep(kind, { slide: slideS }), startMs));
        timers.push(setTimeout(next, legMs));
      } else {
        play(promotes);
      }
    };
    timers.push(setTimeout(next, legMs));
  };

  // Le tour de l'ordinateur : après une courte pause il calcule son coup (dans un worker), puis le joue. Une rafle se montre prise après prise, comme quand on la joue soi-même.
  // Tout s'arrête si le tour change avant la fin (annuler, abandon, quitter l'écran).
  useEffect(() => {
    if (!cpuTurn) return undefined;
    const len = moves.length;
    const timers = [];
    const board = game.board;
    const job = thinkMove({ board, side: cpuSide, level: cpu.level, mandatory: settings.mandatory, suicide: settings.suicide, delay: 350 });
    const slowTimer = setTimeout(() => setSlowThink(true), 700);
    timers.push(slowTimer);
    job.promise.then((move) => {
      const chosen = move || legalMoves(board, cpuSide, { mandatory: settings.mandatory })[0] || null;
      if (!chosen) return;
      clearTimeout(slowTimer);
      setSlowThink(false); // BibAI a choisi son coup : sa pièce qui bouge suffit à le dire
      showOpponentMove(board, chosen, len, timers);
    });
    return () => {
      job.cancel();
      timers.forEach(clearTimeout);
      setSlowThink(false);
      setSel([]); // un coup montré à moitié ne reste pas affiché si BibAI recommence
    };
  }, [cpuTurn, moves.length, level, settings.mandatory, settings.suicide]); // si le niveau, la prise obligatoire ou le mode suicide change pendant que BibAI réfléchit, il recommence avec le nouveau

  // En ligne, le serveur fait foi. Un coup de l'adversaire arrive : il se montre comme celui de BibAI. Si ma partie a divergé de celle du serveur (mon coup a été refusé), je reprends la sienne.
  const serverMovesRef = useRef([]);
  serverMovesRef.current = isOnline ? online.view.moves : [];
  const serverLen = isOnline ? online.view.moves.length : 0;
  useEffect(() => {
    if (!isOnline) return undefined;
    const target = serverMovesRef.current;
    const same = (a, b) => a.length === b.length && a.every((n, i) => n === b[i]);
    for (let i = 0; i < Math.min(moves.length, target.length); i++) {
      if (!same(moves[i], target[i])) {
        setSel([]);
        setMoves(target);
        return undefined;
      }
    }
    if (moves.length >= target.length) return undefined; // à jour, ou mon coup n'est pas encore confirmé par le serveur
    const board = game.board;
    const chosen = over ? null : completedMove(legalMoves(board, game.turn, { mandatory: false }), target[moves.length]);
    if (!chosen) {
      setSel([]);
      setMoves(target); // la partie est finie (ou le coup ne se joue pas ici) : on prend la partie du serveur sans l'animer
      return undefined;
    }
    const timers = [];
    showOpponentMove(board, chosen, moves.length, timers);
    return () => {
      timers.forEach(clearTimeout);
      setSel([]);
    };
  }, [serverLen, moves.length]);

  // En ligne, une fin constatée sur le damier (plus de coup possible, même position trois fois, 25 coups de dames) est signalée au serveur : le premier téléphone qui la voit suffit ; en cas d'échec, on réessaie.
  const autoReason = isOnline && result && AUTO_REASONS.includes(result.reason) ? result.reason : null;
  const autoWinner = autoReason ? result.winner : null;
  const onlineStatus = isOnline ? online.view.status : null;
  useEffect(() => {
    if (!autoReason || onlineStatus !== "playing") return undefined;
    let stopped = false;
    let timer = null;
    const send = async () => {
      const res = await online.report(autoReason, autoWinner);
      if (!stopped && res.error) timer = setTimeout(send, 3000);
    };
    send();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [autoReason, autoWinner, onlineStatus]);

  // En ligne, la nulle proposée par l'autre joueur : il faut répondre. Celle que j'ai proposée reste affichée jusqu'à la réponse ; un refus se dit.
  const drawFromOther = isOnline && !over && online.view.status === "playing" && !!online.view.draw_offer && online.view.draw_offer !== online.view.me;
  const askingDraw = useRef(false);
  useEffect(() => {
    if (!drawFromOther || askingDraw.current) return;
    askingDraw.current = true;
    (async () => {
      const accepted = await askConfirm({ title: `${nameOf(-mySide)} propose la nulle`, confirmLabel: "Accepter", cancelLabel: "Refuser" });
      askingDraw.current = false;
      await online.answerDraw(accepted);
    })();
  }, [drawFromOther]);
  const offerByMe = isOnline && !over && online.view.status === "playing" && online.view.draw_offer === online.view.me;
  const myOfferAt = useRef(null); // le nombre de coups du serveur quand j'ai proposé la nulle
  useEffect(() => {
    if (!isOnline) return;
    if (offerByMe) {
      myOfferAt.current = serverLen;
    } else if (myOfferAt.current !== null) {
      if (onlineStatus === "playing" && serverLen === myOfferAt.current) say(`${nameOf(-mySide)} refuse la nulle`); // l'offre a disparu sans coup joué : refusée
      myOfferAt.current = null;
    }
  }, [offerByMe]);

  // En ligne, la revanche (partie finie) : celle que l'autre propose demande une réponse ; celle que j'ai proposée reste affichée jusqu'à la réponse ; un refus se dit.
  // Acceptée, la nouvelle partie démarre toute seule (OnlineGame passe dessus dès que `next_code` arrive).
  const rematchOpen = isOnline && online.view.status === "finished" && !online.view.next_code;
  const rematchFromOther = rematchOpen && !!online.view.rematch && online.view.rematch !== online.view.me;
  const rematchByMe = rematchOpen && online.view.rematch === online.view.me;
  const askingRematch = useRef(false);
  useEffect(() => {
    if (!rematchFromOther || askingRematch.current) return;
    askingRematch.current = true;
    (async () => {
      const accepted = await askConfirm({ title: `${nameOf(-mySide)} propose la revanche`, confirmLabel: "Accepter", cancelLabel: "Refuser" });
      askingRematch.current = false;
      if (accepted) await online.rematch();
      else await online.declineRematch();
    })();
  }, [rematchFromOther]);
  const [rematchNote, setRematchNote] = useState("");
  const wasRematchByMe = useRef(false);
  useEffect(() => {
    if (!isOnline) return;
    if (rematchByMe) {
      wasRematchByMe.current = true;
      setRematchNote("");
    } else if (wasRematchByMe.current) {
      wasRematchByMe.current = false;
      if (rematchOpen) setRematchNote(`${nameOf(-mySide)} refuse la revanche`); // ma proposition a disparu sans nouvelle partie : refusée
    }
  }, [rematchByMe]);
  const overNote = rematchByMe ? `Revanche proposée à ${nameOf(-mySide)}` : rematchNote;

  // Ce qu'on voit pendant une rafle en cours : la pièce déjà posée sur son dernier atterrissage, les pièces sautées assombries.
  const partial = sel.length > 1 ? movesStartingWith(legal, sel)[0] : null;
  const jumped = partial ? partial.captured.slice(0, sel.length - 1) : [];
  const steps = sel.length && !waiting ? nextSteps(legal, sel) : [];
  const capturers = useMemo(() => (!waiting && settings.hints ? new Set(legal.filter((m) => m.captured.length > 0).map((m) => m.path[0])) : new Set()), [legal, waiting, settings.hints]); // le cercle vert des pièces qui peuvent prendre : un réglage (prise obligatoire : une autre pièce est refusée ; prise facultative : il montre ce qu'on peut prendre)

  // En ligne : mon coup se joue tout de suite à l'écran, puis part au serveur. S'il est refusé (la partie a changé), je reprends la partie du serveur ; si le réseau manque, je réessaie jusqu'à ce que le serveur le confirme ou dise autre chose.
  const alive = useRef(true);
  useEffect(() => () => { alive.current = false; }, []);
  const sendMove = async (path, expectedLen) => {
    let res = await online.play(expectedLen, path);
    while (res.error === "checkers_network" && alive.current) {
      say("Connexion perdue");
      await new Promise((r) => setTimeout(r, 3000));
      if (!alive.current) return;
      res = await online.play(expectedLen, path);
    }
    if (!res.error) return;
    const latest = await online.refresh();
    setSel([]);
    if (latest) setMoves(latest.moves);
    say("");
  };

  const commit = (path, dragged = false) => {
    const played = completedMove(legal, path);
    if (played) {
      beep(played.captured.length ? "capture" : "move", { slide: dragged ? 0 : 0.18 }); // (déposée au doigt, la pièce est déjà arrivée : seulement le toc)
      if (promotesAt(game.board[path[0]], path[path.length - 1])) later(150, "king");
    }
    setMoves((list) => [...list, path]);
    setSel([]);
    say("");
    if (isOnline) sendMove(path, moves.length);
  };

  const tap = (sq) => {
    if (over || waiting) return;
    const piece = game.board[sq];
    if (sel.length && steps.includes(sq)) {
      const path = [...sel, sq];
      if (completedMove(legal, path)) commit(path);
      else {
        setSel(path);
        beep("capture", { slide: 0.18 }); // un atterrissage au milieu d'une rafle
      }
      return;
    }
    if (sel.length > 1) {
      if (sq === sel[0]) setSel([]); // retour au départ de la rafle
      return;
    }
    if (piece && Math.sign(piece) === game.turn) {
      if (movesStartingWith(legal, [sq]).length) {
        setSel(sel[0] === sq ? [] : [sq]);
        say("");
      } else {
        setSel([]);
        say(mustCapture ? "Prise obligatoire" : "Ce pion ne peut pas bouger");
      }
      return;
    }
    setSel([]);
  };

  // Contre l'ordinateur, « Annuler » revient au dernier moment où c'était au joueur de jouer (son coup et la réponse de l'ordinateur disparaissent ensemble). Renvoie le nombre de coups à garder, ou -1.
  const undoTarget = () => {
    for (let k = moves.length - 1; k >= 0; k--) if ((k % 2 === 0 ? WHITE : BLACK) === humanSide) return k;
    return -1;
  };
  const canUndo = settings.undo && (!!end || (isCpu ? undoTarget() >= 0 : moves.length > 0)); // le réglage « Annuler un coup » peut interdire le retour en arrière
  const undo = () => {
    if (!canUndo) return;
    setSel([]);
    say("");
    if (end) setEnd(null);
    else if (isCpu) {
      const keep = undoTarget();
      setMoves((list) => list.slice(0, keep));
    } else setMoves((list) => list.slice(0, -1));
  };

  const finishBy = async (reason) => {
    if (over) return;
    if (isOnline) {
      const other = nameOf(-mySide);
      if (reason === "agreement") {
        const proposed = await askConfirm({ title: "Proposer la nulle ?", message: `${other} accepte ou refuse.`, confirmLabel: "Proposer" });
        if (!proposed || gameRef.current.result) return;
        const res = await online.offerDraw();
        if (res.error) say("Connexion perdue");
        return;
      }
      const resigned = await askConfirm({ title: `${nameOf(mySide)} abandonne ?`, message: `${other} gagne la partie.`, confirmLabel: "Abandonner", danger: true });
      if (!resigned || gameRef.current.result) return;
      setSel([]);
      say("");
      const res = await online.resign();
      if (res.error) say("Connexion perdue");
      return;
    }
    if (isCpu) {
      if (reason === "agreement") {
        const proposed = await askConfirm({ title: "Proposer la nulle ?", message: `${CPU_NAME} accepte ou refuse.`, confirmLabel: "Proposer" });
        const g = gameRef.current;
        if (!proposed || g.result) return;
        if (acceptsDraw(g.board, g.turn, cpuSide, cpu.level, { mandatory: settings.mandatory, suicide: settings.suicide })) {
          setSel([]);
          say("");
          setEnd({ reason });
        } else {
          say(`${CPU_NAME} refuse la nulle`);
        }
        return;
      }
      const resigned = await askConfirm({ title: `${nameOf(humanSide)} abandonne ?`, message: `${CPU_NAME} gagne la partie.`, confirmLabel: "Abandonner", danger: true });
      if (!resigned || gameRef.current.result) return;
      setSel([]);
      say("");
      setEnd({ reason, loser: humanSide });
      return;
    }
    const ok =
      reason === "agreement"
        ? await askConfirm({ title: "Partie nulle ?", message: "Les deux joueurs sont d'accord pour arrêter la partie sans gagnant.", confirmLabel: "Nulle" })
        : await askConfirm({ title: `${nameOf(game.turn)} abandonne ?`, message: `${nameOf(-game.turn)} gagne la partie.`, confirmLabel: "Abandonner", danger: true });
    if (!ok) return;
    setSel([]);
    say("");
    setEnd({ reason });
  };

  const restart = async () => {
    if (isCpu || isOnline) {
      onNewGame();
      return;
    }
    if (moves.length && !over) {
      const ok = await askConfirm({ title: "Recommencer ?", message: "La partie en cours sera effacée.", confirmLabel: "Recommencer", danger: true });
      if (!ok) return;
    }
    setMoves([]);
    setEnd(null);
    setSel([]);
    say("");
  };

  // Réglages : choisir une couleur déjà prise par l'autre joueur échange les deux couleurs.
  const pickColor = (which, color) => {
    setSettings((s) => {
      const other = { first: "second", second: "first", mine: "theirs", theirs: "mine" }[which];
      if (s[which] === color) return s;
      if (s[other] === color) return { ...s, [which]: color, [other]: s[which] };
      return { ...s, [which]: color };
    });
  };
  const toggleRule = (key) => {
    if (key === "sound" && !settings.sound) {
      unlockSound(); // on l'allume : un petit déplacement pour l'entendre tout de suite
      playSound("move");
    }
    setSettings((s) => ({ ...s, [key]: !s[key] }));
    if (key === "mandatory") setSel([]); // les coups permis changent : le chemin en cours ne vaut plus
  };
  const pickCells = (cells) => setSettings((s) => (s.cells === cells ? s : { ...s, cells }));
  // Le niveau de BibAI se change en cours de partie (le coup suivant en tient compte) ; le dernier niveau choisi devient celui proposé à la prochaine partie.
  const changeLevel = (k) => {
    setLevel(k);
    try {
      localStorage.setItem(CPU_SETUP_KEY, JSON.stringify({ ...loadCpuSetup(), level: k }));
    } catch {
      /* stockage indisponible : sans importance */
    }
  };

  // ---- Glisser une pièce (en plus de la toucher) : on la traîne jusqu'à l'une des cases allumées et on la lâche.
  // Lâcher ailleurs ramène la pièce chez elle (elle reste choisie, ses cases restent allumées). Une rafle se joue un glissement par prise, comme au toucher.
  const squareAt = (x, y) => {
    const c = Math.floor(x / 10);
    const r = Math.floor(y / 10);
    if (c < 0 || c >= SIZE || r < 0 || r >= SIZE) return null;
    const sq = (flipped ? SIZE - 1 - r : r) * SIZE + (flipped ? SIZE - 1 - c : c);
    return isDark(sq) ? sq : null;
  };
  const pointOnBoard = (e) => {
    const rect = boardRef.current.getBoundingClientRect();
    return { x: ((e.clientX - rect.left) / rect.width) * 100, y: ((e.clientY - rect.top) / rect.height) * 100 };
  };
  const pointerDown = (e, sq) => {
    if (over || waiting || settingsOpen || !settings.drag || !e.isPrimary || (e.pointerType === "mouse" && e.button !== 0)) return;
    let pieceSq = null;
    if (sel.length > 1) {
      if (sq === sel[sel.length - 1]) pieceSq = sel[0]; // en pleine rafle, on reprend la pièce là où elle est posée
    } else if (Math.sign(game.board[sq]) === game.turn && movesStartingWith(legal, [sq]).length) {
      pieceSq = sq;
    }
    if (pieceSq === null) return;
    dragRef.current = { pointerId: e.pointerId, pieceSq, startX: e.clientX, startY: e.clientY, moved: false, lift: e.pointerType === "mouse" ? 0 : DRAG_LIFT };
  };
  const pointerMove = (e) => {
    const d = dragRef.current;
    if (!d || e.pointerId !== d.pointerId) return;
    if (!d.moved) {
      if (Math.hypot(e.clientX - d.startX, e.clientY - d.startY) < 6) return; // en dessous : c'est un simple toucher
      d.moved = true;
      try {
        boardRef.current.setPointerCapture(e.pointerId);
      } catch {
        /* sans importance */
      }
      if (sel.length <= 1) setSel([d.pieceSq]);
      say("");
    }
    const pt = pointOnBoard(e);
    setDrag({ pieceSq: d.pieceSq, x: pt.x, y: pt.y - d.lift });
  };
  const pointerEnd = (e) => {
    const d = dragRef.current;
    if (!d || e.pointerId !== d.pointerId) return;
    dragRef.current = null;
    if (!d.moved) return;
    ignoreClickUntil.current = Date.now() + 400;
    setDrag(null);
    if (e.type === "pointercancel") return;
    const pt = pointOnBoard(e);
    const target = squareAt(pt.x, pt.y - d.lift);
    const base = sel.length > 1 ? sel : [d.pieceSq];
    if (target !== null && nextSteps(legal, base).includes(target)) {
      const path = [...base, target];
      if (completedMove(legal, path)) commit(path, true);
      else {
        setSel(path);
        beep("capture", { slide: 0 });
      }
    } else if (sel.length > 1 && target === sel[0]) {
      setSel([]); // lâchée sur la case de départ de la rafle : retour au départ
    }
  };

  // ---- Le damier : cases dessinées en pourcentage (le damier prend la largeur disponible, jusqu'à 420 px)
  const place = (sq) => {
    const r = flipped ? SIZE - 1 - rowOf(sq) : rowOf(sq);
    const c = flipped ? SIZE - 1 - colOf(sq) : colOf(sq);
    return { left: `${c * 10}%`, top: `${r * 10}%` };
  };
  const shown = []; // les pièces à dessiner : { id, sq, value }
  game.board.forEach((value, sq) => {
    if (value) shown.push({ id: ids[sq] ?? sq, sq, value });
  });
  // Pendant une rafle : la pièce jouée est dessinée sur son dernier atterrissage.
  const moving = sel.length > 1 ? sel[0] : null;
  const movingTo = sel.length > 1 ? sel[sel.length - 1] : null;
  const lastFrom = game.lastMove ? game.lastMove.path[0] : null;
  const lastTo = game.lastMove ? game.lastMove.path[game.lastMove.path.length - 1] : null;

  const counts = { [WHITE]: countPieces(game.board, WHITE).total, [BLACK]: countPieces(game.board, BLACK).total };
  const topSide = flipped ? WHITE : BLACK;
  const bottomSide = -topSide;
  const onlineNote = !isOnline || over ? "" : offerByMe ? `Nulle proposée à ${nameOf(-mySide)}` : moves.length === 0 ? (mySide === WHITE ? "Tu commences" : `${nameOf(WHITE)} commence`) : ""; // en ligne : la nulle en attente, et au départ qui commence (le tirage est fait par le serveur)
  const resultTitle = result ? (result.winner === 0 ? "Partie nulle" : `${nameOf(result.winner)} gagne`) : "";
  const resultReason = result ? REASONS[result.reason](result.winner, nameOf, isCpu, game.suicide) : "";

  const playColor = settings.cells === "black" ? BOARD_BLACK : BOARD_BLUE; // les cases où l'on joue
  const otherColor = settings.cells === "black" ? BOARD_BLUE : BOARD_BLACK; // les cases où l'on ne joue pas
  const lastColor = settings.cells === "black" ? LAST_ON_BLACK : LAST_ON_BLUE; // les deux cases du dernier coup
  const squares = [];
  const grabbable = new Set(over || waiting || settingsOpen || !settings.drag ? [] : sel.length > 1 ? [sel[sel.length - 1]] : legal.map((m) => m.path[0])); // là où une pièce peut être prise en main
  const dropSq = drag ? squareAt(drag.x, drag.y) : null;
  for (let sq = 0; sq < SIZE * SIZE; sq++) {
    if (!isDark(sq)) continue;
    const isStep = steps.includes(sq);
    const isSel = (sel.length === 1 && sel[0] === sq) || (drag && dropSq === sq && isStep);
    const isLast = settings.last && (sq === lastFrom || sq === lastTo) && !sel.length;
    squares.push(
      <div
        key={sq}
        data-sq={sq}
        data-step={isStep ? "1" : undefined}
        onClick={() => {
          if (Date.now() < ignoreClickUntil.current) return;
          tap(sq);
        }}
        onPointerDown={(e) => pointerDown(e, sq)}
        style={{ position: "absolute", width: "10%", height: "10%", ...place(sq), background: isLast ? lastColor : playColor, cursor: over ? "default" : grabbable.has(sq) ? "grab" : "pointer", touchAction: grabbable.has(sq) ? "none" : undefined, boxShadow: isSel ? `inset 0 0 0 2px ${COLORS.amber}` : "none" }}
      >
        {isStep && <span style={{ position: "absolute", left: "34%", top: "34%", width: "32%", height: "32%", borderRadius: "50%", background: COLORS.amber, opacity: 0.9 }} />}
        {moving === sq && <span style={{ position: "absolute", left: "11%", top: "11%", width: "78%", height: "78%", borderRadius: "50%", boxSizing: "border-box", border: `2px dashed ${COLORS.inkSoft}` }} />}
      </div>
    );
  }

  return (
    <div style={{ padding: "8px 20px 28px", display: "flex", flexDirection: "column", flex: 1, overflowX: "clip" }}>
      <PageHeader onBack={onBack} />
      <GameTitle />

      <div style={{ width: "100%", maxWidth: "420px", margin: "0 auto", display: "flex", flexDirection: "column" }}>
        <SideStrip place="top" side={topSide} color={colorOf[topSide]} name={stripName(topSide)} count={counts[topSide]} turn={game.turn} over={over} />
        <div ref={boardRef} onPointerMove={pointerMove} onPointerUp={pointerEnd} onPointerCancel={pointerEnd} data-checkers-board data-flipped={flipped ? "1" : "0"} style={{ position: "relative", width: "100%", aspectRatio: "1 / 1", background: otherColor, borderRadius: "6px", overflow: "hidden", boxShadow: `0 0 0 2px ${COLORS.paperAlt}`, touchAction: "manipulation", userSelect: "none", WebkitUserSelect: "none", WebkitTouchCallout: "none" }}>
          {squares}
          {shown.map(({ id, sq, value }) => {
            const at = moving === sq ? movingTo : sq;
            const side = Math.sign(value);
            const dim = jumped.includes(sq);
            const canCapture = !sel.length && capturers.has(sq);
            const dragged = !!drag && drag.pieceSq === sq;
            const lifted = waiting && moving === sq; // la pièce que l'adversaire déplace
            const taken = waiting && dim; // une pièce qu'il vient de prendre
            return (
              <div
                key={id}
                data-piece={sq}
                data-side={side === WHITE ? "first" : "second"}
                data-color={colorOf[side]}
                data-king={Math.abs(value) === 2 ? "1" : "0"}
                style={{
                  position: "absolute",
                  width: "10%",
                  height: "10%",
                  ...place(at),
                  ...(dragged ? { left: `${drag.x - 5}%`, top: `${drag.y - 5}%`, zIndex: 5, transform: "scale(1.15)", filter: "drop-shadow(0 3px 4px rgba(0,0,0,.55))" } : null),
                  ...(lifted ? { zIndex: 4, transform: "scale(1.14)", filter: "drop-shadow(0 3px 4px rgba(0,0,0,.55))" } : null),
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  pointerEvents: "none",
                  opacity: dim ? (taken ? 0 : 0.3) : 1,
                  transition: reduceMotion || dragged
                    ? "none"
                    : lifted
                      ? `left ${MOVE_MS}ms ease-in-out ${LIFT_MS}ms, top ${MOVE_MS}ms ease-in-out ${LIFT_MS}ms, transform ${LIFT_MS}ms ease, filter ${LIFT_MS}ms ease`
                      : taken
                        ? `opacity 260ms ease ${LIFT_MS + MOVE_MS / 2}ms`
                        : "left .2s ease, top .2s ease, opacity .2s ease, transform .2s ease, filter .2s ease",
                }}
              >
                <span style={{ display: "block", width: "80%", height: "80%", borderRadius: "50%", boxShadow: canCapture ? `0 0 0 1.5px ${NAVY}, 0 0 0 3.5px ${COLORS.amber}` : "none" }}>
                  <Piece color={colorOf[side]} king={Math.abs(value) === 2} size="100%" />
                </span>
              </div>
            );
          })}
        </div>
        <SideStrip place="bottom" side={bottomSide} color={colorOf[bottomSide]} name={stripName(bottomSide)} count={counts[bottomSide]} turn={game.turn} over={over} />

        {/* La ligne d'information : une remarque courte, ou le résultat. Sa place est réservée pour que le damier ne bouge pas. */}
        <div data-checkers-info style={{ minHeight: "58px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center", marginTop: "4px" }}>
          {over ? (
            <>
              <div data-checkers-result style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "20px", color: COLORS.amber }}>{resultTitle}</div>
              <div style={{ fontSize: "12px", color: COLORS.inkSoft }}>{resultReason}</div>
              {isOnline && <div data-checkers-rematch-note style={{ fontSize: "13px", color: COLORS.ink, marginTop: "2px", minHeight: "18px" }}>{overNote}</div>}
            </>
          ) : (
            <>
              <div data-checkers-hint style={{ fontSize: "13px", color: COLORS.ink, minHeight: "18px" }}>{hint || onlineNote || (cpuTurn && slowThink ? <BibAIPlaying /> : "")}</div>
              {game.suicide && <div data-checkers-tag style={{ marginTop: "4px", fontSize: "11.5px", fontWeight: 700, color: COLORS.amber, letterSpacing: "0.04em", textTransform: "uppercase" }}>Mode suicide : qui perd gagne</div>}
            </>
          )}
        </div>

        {/* Les petits boutons ronds, chacun avec son titre dessous. La partie finie, « Nulle » devient « Nouvelle partie » et « Abandon » disparaît (sa place reste réservée) ; en ligne, cette place porte « Revanche » (elle disparaît une fois la revanche proposée). */}
        <div style={{ display: "flex", justifyContent: "center", alignItems: "flex-start", gap: "6px", marginTop: "6px" }}>
          {!isOnline && <RoundButton dataKey="undo" icon="refresh" mirror label="Annuler" title="Annuler le dernier coup" onClick={undo} disabled={!canUndo} />}
          <RoundButton dataKey="flip" icon="sort" label="Retourner" title="Retourner le damier" onClick={() => setFlipped((f) => !f)} active={flipped} />
          {over ? (
            <RoundButton dataKey="new" icon="plus" label="Nouvelle partie" onClick={restart} active />
          ) : (
            <RoundButton dataKey="draw" icon="peace" label="Nulle" title="Proposer la nulle" onClick={() => finishBy("agreement")} />
          )}
          {isOnline && over ? (
            <RoundButton dataKey="rematch" icon="repeat" label="Revanche" title="Proposer la revanche" onClick={() => online.rematch()} active hidden={!rematchOpen || rematchByMe} />
          ) : (
            <RoundButton dataKey="resign" icon="x" label="Abandon" title="Abandonner" onClick={() => finishBy("resign")} hidden={over} />
          )}
          <RoundButton dataKey="settings" icon="sliders" label="Réglages" onClick={() => setSettingsOpen(true)} active={settingsOpen} />
        </div>
      </div>

      {settingsOpen && <SettingsSheet settings={settings} names={names} onColor={pickColor} onToggle={toggleRule} onCells={pickCells} onClose={() => setSettingsOpen(false)} cpuLevel={isCpu ? level : null} onLevel={changeLevel} online={isOnline} />}

      <PageFooterNav onBack={onBack} />
    </div>
  );
}

// ---------------------------------------------------------------- Le choix du mode, le réglage contre l'ordinateur, et l'écran qui les enchaîne

// Le premier écran du jeu : comment jouer. Une ligne par mode (seuls les modes qui existent sont là).
function CheckersMenu({ onBack, onLocal, onCpu, onOnline, onOpenGame }) {
  const [error, setError] = useState("");
  const row = (dataKey, label, onClick) => (
    <button
      key={dataKey}
      type="button"
      data-checkers-mode={dataKey}
      onClick={onClick}
      style={{ display: "flex", alignItems: "center", gap: "12px", width: "100%", boxSizing: "border-box", background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "12px", padding: "16px", marginBottom: "12px", cursor: "pointer", textAlign: "left", fontSize: "14.5px", fontWeight: 700, color: COLORS.ink }}
    >
      <span aria-hidden="true" style={{ width: "4px", height: "18px", background: COLORS.amber, borderRadius: "2px", flexShrink: 0 }} />
      <span>{label}</span>
    </button>
  );
  return (
    <div style={{ padding: "8px 20px 28px", display: "flex", flexDirection: "column", flex: 1, overflowX: "clip" }}>
      <PageHeader onBack={onBack} />
      <GameTitle />
      <div style={{ width: "100%", maxWidth: "420px", margin: "0 auto" }}>
        {row("local", <>2 Biba<span style={{ color: COLORS.amber }}>x</span> - 1 seul téléphone</>, onLocal)}
        {row("cpu", <>vs. <BibAI /></>, onCpu)}
        {row("online", "En ligne", onOnline)}
        {/* Mes parties en ligne pas finies, tout de suite sur la première page (Mehdi, 2026-12-31 19:40). */}
        <OnlineGamesList onOpen={onOpenGame} onError={setError} />
        {error && <div data-checkers-menu-error style={{ fontSize: "12.5px", color: COLORS.pinkFluo, margin: "-4px 0 8px 2px" }}>{error}</div>}
      </div>
      <PageFooterNav onBack={onBack} />
    </div>
  );
}

// Une rangée de pastilles de même largeur (celle de la plus large), alignées à gauche.
function PillGroup({ count, children }) {
  return (
    <div data-checkers-pills style={{ display: "grid", gridTemplateColumns: `repeat(${count}, 1fr)`, width: "max-content", maxWidth: "100%", gap: "8px" }}>
      {children}
    </div>
  );
}

// Un petit choix en forme de pastille (niveau, camp) : anneau discret, anneau et texte ambre quand il est choisi.
function Pill({ selected, onClick, dataKey, children }) {
  return (
    <button
      type="button"
      data-checkers-pill={dataKey}
      aria-pressed={selected}
      onClick={onClick}
      style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "8px", height: "26px", boxSizing: "border-box", padding: "0 14px", borderRadius: "999px", border: "none", background: NAVY, boxShadow: selected ? `0 0 0 2px ${COLORS.amber}` : `0 0 0 1px ${COLORS.paperAlt}`, color: selected ? COLORS.amber : COLORS.inkSoft, fontSize: "13px", fontWeight: 600, cursor: "pointer", whiteSpace: "nowrap" }}
    >
      {children}
    </button>
  );
}

// Avant une partie contre l'ordinateur : son niveau, et le camp du joueur (celui qui commence est le Joueur 1, en bas du damier). « Jouer » lance la partie.
function CheckersSetup({ onBack, onPlay }) {
  const [setup, setSetup] = useState(loadCpuSetup);
  const settings = useMemo(loadSettings, []); // la couleur des pièces des deux camps (elle se règle pendant la partie)
  return (
    <div style={{ padding: "8px 20px 28px", display: "flex", flexDirection: "column", flex: 1, overflowX: "clip" }}>
      <PageHeader onBack={onBack} />
      <GameTitle />
      <div data-checkers-setup style={{ width: "100%", maxWidth: "420px", margin: "0 auto" }}>
        <SectionTitle margin="0 0 10px">Niveau</SectionTitle>
        <PillGroup count={LEVELS.length}>
          {LEVELS.map((k) => (
            <Pill key={k} dataKey={`level:${k}`} selected={setup.level === k} onClick={() => setSetup((v) => ({ ...v, level: k }))}>
              {LEVEL_NAMES[k]}
            </Pill>
          ))}
        </PillGroup>
        <SectionTitle margin="22px 0 10px">Qui commence ?</SectionTitle>
        <PillGroup count={2}>
          <Pill dataKey="side:first" selected={setup.side === WHITE} onClick={() => setSetup((v) => ({ ...v, side: WHITE }))}>
            <Piece color={settings.first} king={false} size={16} />
            Moi
          </Pill>
          <Pill dataKey="side:second" selected={setup.side === BLACK} onClick={() => setSetup((v) => ({ ...v, side: BLACK }))}>
            <Piece color={settings.second} king={false} size={16} />
            <span>
              <BibAI />
            </span>
          </Pill>
        </PillGroup>
        <div style={{ display: "flex", justifyContent: "center", marginTop: "26px" }}>
          <RoundButton dataKey="play" icon="play" label="Jouer" onClick={() => onPlay(setup)} active size={68} labelSize={13} labelColor={COLORS.ink} />
        </div>
      </div>
      <PageFooterNav onBack={onBack} />
    </div>
  );
}

// L'écran du jeu : d'abord le choix du mode ; « À deux » ouvre la partie gardée (ou une nouvelle) ; « Contre l'ordinateur » reprend la partie en cours, sinon demande le niveau et le camp.
export function CheckersScreen({ onBack, players, myName, openGame, onOpenGameUsed }) {
  // `openGame` : la vue d'une partie en ligne à ouvrir tout de suite (l'invitation acceptée depuis le centre de notifications) ; on la garde ici le temps de la première visite de l'écran « En ligne ».
  const [firstGame, setFirstGame] = useState(openGame || null);
  const [view, setView] = useState(openGame ? "online" : "menu"); // menu | setup | local | cpu | online
  useEffect(() => {
    if (openGame) onOpenGameUsed?.();
  }, []);
  const [run, setRun] = useState(0); // change à chaque nouvelle partie contre l'ordinateur (l'écran de la partie repart de zéro)
  // L'appareil n'autorise le son qu'après un geste : chaque toucher prépare le bruitage (voir checkersSound.js).
  useEffect(() => {
    const events = ["pointerup", "touchend", "click", "keydown"];
    events.forEach((e) => document.addEventListener(e, unlockSound, { passive: true }));
    return () => events.forEach((e) => document.removeEventListener(e, unlockSound));
  }, []);
  const startCpu = (setup) => {
    try {
      localStorage.setItem(CPU_SETUP_KEY, JSON.stringify(setup));
      localStorage.setItem(STORAGE_KEYS.cpu, JSON.stringify({ moves: [], end: null, flipped: setup.side === BLACK, level: setup.level, side: setup.side })); // sous les pièces du joueur : s'il joue après, le damier est retourné
    } catch {
      /* stockage indisponible : la partie démarre quand même (avec le dernier niveau et camp gardés, à défaut Moyen et Joueur 1) */
    }
    setRun((n) => n + 1);
    setView("cpu");
  };
  if (view === "local") return <CheckersBoard key="local" mode="local" onBack={onBack} players={players} />;
  if (view === "cpu") return <CheckersBoard key={`cpu${run}`} mode="cpu" onBack={onBack} onNewGame={() => setView("setup")} />;
  if (view === "setup") return <CheckersSetup onBack={() => setView("menu")} onPlay={startCpu} />;
  if (view === "online") {
    return (
      <CheckersOnline
        onBack={() => {
          setFirstGame(null);
          setView("menu");
        }}
        myName={myName}
        initialGame={firstGame}
        renderBoard={({ key, online, onBack: leave, onNewGame }) => <CheckersBoard key={`online${key}`} mode="online" online={online} onBack={leave} onNewGame={onNewGame} />}
      />
    );
  }
  return <CheckersMenu onBack={onBack} onLocal={() => setView("local")} onCpu={() => setView(cpuGameInProgress() ? "cpu" : "setup")} onOnline={() => setView("online")} onOpenGame={(game) => { setFirstGame(game); setView("online"); }} />;
}
