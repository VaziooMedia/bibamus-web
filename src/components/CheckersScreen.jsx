// ============================================================
// The Checkers Game (BibaPlay) : le jeu de dames (internationales, 10 × 10), à deux sur le même téléphone, chacun son tour.
// Les règles sont dans checkers.js (calcul pur, testé). Ici : le damier, les toucher, les petites icônes, la partie gardée sur l'appareil.
//
// Jouer : on touche une pièce (ses coups possibles s'allument), puis la case où elle va. Pour une rafle (plusieurs prises d'affilée), on touche les cases
// l'une après l'autre : le coup n'est joué que quand la rafle est complète, les pièces déjà sautées sont assombries, elles disparaissent à la fin.
// Pour revenir en arrière en cours de rafle : toucher la case de départ (le cercle vide).
// ============================================================
import React, { useMemo, useState, useEffect, useRef } from "react";
import { COLORS } from "../constants.js";
import { PageHeader, PageFooterNav } from "./ui.jsx";
import { NavIcon } from "./icons.jsx";
import { askConfirm } from "./ConfirmDialog.jsx";
import { usePlayGameName } from "../data/playGames.js";
import {
  WHITE,
  BLACK,
  SIZE,
  rowOf,
  colOf,
  isDark,
  newGame,
  legalMoves,
  playMove,
  endGame,
  countPieces,
  nextSteps,
  completedMove,
  movesStartingWith,
} from "../checkers.js";

const NAVY = "#0D1B2A";
const STORAGE_KEY = "bibamus.checkers.v1";

// Les deux camps : nom, couleur du pion. Les Blancs sont en bas du damier (et montent), les Noirs en haut.
const SIDES = {
  [WHITE]: { name: "Blancs", plural: "Les Blancs" },
  [BLACK]: { name: "Noirs", plural: "Les Noirs" },
};
const PIECE_STYLE = {
  [WHITE]: { fill: "radial-gradient(circle at 38% 32%, #FFFFFF 0%, #F2F2E8 55%, #CFCFC2 100%)", rim: "#9AA0A8", edge: "#E7E7DC" },
  [BLACK]: { fill: "radial-gradient(circle at 38% 32%, #2A3C52 0%, #0A121C 62%, #05090F 100%)", rim: "#5C6F88", edge: "#1B2A3C" },
};
const BOARD_DARK = "#33557D"; // les cases où l'on joue
const BOARD_LIGHT = "#0F1C2E"; // les cases où l'on ne joue pas

const REASONS = {
  blocked: (winner) => `${SIDES[-winner].plural} ne peuvent plus jouer`,
  agreement: () => "Les joueurs sont d'accord",
  repetition: () => "Même position trois fois",
  kings: () => "25 coups de dames sans prise",
  resign: (winner) => `${SIDES[-winner].plural} abandonnent`,
};

// ---------------------------------------------------------------- La partie, rejouée depuis la liste des coups (cases d'arrivée de chaque coup)
// `moves` : un tableau de chemins ([départ, atterrissage, …]). `end` : null | { reason: "agreement" | "resign" } (fin décidée par les joueurs).
// Les pièces gardent leur identité (`ids`, la case de départ de chaque pièce) pour que le déplacement soit animé.
function replay(moves, end) {
  let game = newGame();
  const ids = new Array(SIZE * SIZE).fill(null);
  game.board.forEach((p, sq) => {
    if (p) ids[sq] = sq;
  });
  for (const path of moves) {
    const move = completedMove(legalMoves(game.board, game.turn), path);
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
  if (end && !game.result) game = endGame(game, end.reason);
  return { game, ids };
}

function loadSaved() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || !Array.isArray(data.moves)) return null;
    const moves = data.moves.filter((p) => Array.isArray(p) && p.every((n) => Number.isInteger(n)));
    const end = data.end && (data.end.reason === "agreement" || data.end.reason === "resign") ? { reason: data.end.reason } : null;
    return { moves, end, flipped: !!data.flipped };
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------- Dessins

// Une pièce (pion ou dame) : un disque avec un anneau ; la dame porte la couronne de l'app.
function Piece({ side, king, size }) {
  const s = PIECE_STYLE[side];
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
      {king && <NavIcon name="crown" size={typeof size === "number" ? Math.round(size * 0.52) : "52%"} color={COLORS.amber} filled />}
    </span>
  );
}

// La petite icône ronde de la carte du jeu dans BibaPlay (et du titre) : un pion à anneau, sur fond bleu nuit, vert fluo comme les autres.
export function CheckersDisc({ size = 24 }) {
  return (
    <span style={{ display: "block", width: size, height: size, borderRadius: "50%", background: NAVY, flexShrink: 0 }}>
      <svg viewBox="0 0 200 200" width={size} height={size} style={{ display: "block" }} aria-hidden="true">
        <circle cx="100" cy="100" r="52" fill="none" stroke={COLORS.amber} strokeWidth="11" />
        <circle cx="100" cy="100" r="28" fill="none" stroke={COLORS.amber} strokeWidth="9" />
      </svg>
    </span>
  );
}

// Un petit bouton rond du bas : 44 px, anneau discret, icône grise (verte quand le geste est en cours).
function RoundButton({ icon, label, onClick, disabled, active }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      data-checkers-button={label}
      style={{
        width: "44px",
        height: "44px",
        borderRadius: "50%",
        border: "none",
        padding: 0,
        background: NAVY,
        boxShadow: active ? `0 0 0 2px ${COLORS.amber}` : `0 0 0 1px ${COLORS.paperAlt}`,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        cursor: disabled ? "default" : "pointer",
        opacity: disabled ? 0.35 : 1,
        flexShrink: 0,
      }}
    >
      <NavIcon name={icon} size={21} color={active ? COLORS.amber : COLORS.inkSoft} />
    </button>
  );
}

// La bande d'un camp (au-dessus ou en dessous du damier) : un petit pion, son nom, son nombre de pièces ; en vert quand c'est son tour.
function SideStrip({ side, count, turn, over }) {
  const active = turn === side && !over;
  return (
    <div
      data-side-strip={side === WHITE ? "white" : "black"}
      data-active={active ? "1" : "0"}
      style={{ display: "flex", alignItems: "center", gap: "8px", height: "30px", color: active ? COLORS.amber : COLORS.inkSoft, fontSize: "14px", fontWeight: 700, fontFamily: "'Urbanist', sans-serif" }}
    >
      <Piece side={side} king={false} size={20} />
      <span>{SIDES[side].name}</span>
      <span style={{ fontWeight: 600, opacity: 0.8 }}>{count}</span>
      {active && <span aria-hidden="true" style={{ width: 0, height: 0, borderTop: "5px solid transparent", borderBottom: "5px solid transparent", borderLeft: `7px solid ${COLORS.amber}` }} />}
    </div>
  );
}

// ---------------------------------------------------------------- L'écran

export function CheckersScreen({ onBack }) {
  const gameTitle = usePlayGameName("checkers"); // le nom réglé depuis la Gestion (Fonctionnalités → BibaPlay), sinon « The Checkers Game »
  const saved = useMemo(loadSaved, []);
  const [moves, setMoves] = useState(saved ? saved.moves : []);
  const [end, setEnd] = useState(saved ? saved.end : null);
  const [flipped, setFlipped] = useState(saved ? saved.flipped : false);
  const [sel, setSel] = useState([]); // le chemin en cours : [case de la pièce, atterrissages déjà choisis…]
  const [hint, setHint] = useState("");
  const hintTimer = useRef(null);
  const reduceMotion = useMemo(() => typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches, []);

  const { game, ids } = useMemo(() => replay(moves, end), [moves, end]);
  const over = !!game.result;
  const legal = useMemo(() => (over ? [] : legalMoves(game.board, game.turn)), [game, over]);
  const mustCapture = legal.length > 0 && legal[0].captured.length > 0;

  // La partie reste sur l'appareil : on la retrouve en revenant sur l'écran.
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ moves, end, flipped }));
    } catch {
      /* stockage indisponible : sans importance */
    }
  }, [moves, end, flipped]);
  useEffect(() => () => clearTimeout(hintTimer.current), []);

  const say = (text) => {
    clearTimeout(hintTimer.current);
    setHint(text);
    if (text) hintTimer.current = setTimeout(() => setHint(""), 2600);
  };

  // Ce qu'on voit pendant une rafle en cours : la pièce déjà posée sur son dernier atterrissage, les pièces sautées assombries.
  const partial = sel.length > 1 ? movesStartingWith(legal, sel)[0] : null;
  const jumped = partial ? partial.captured.slice(0, sel.length - 1) : [];
  const steps = sel.length ? nextSteps(legal, sel) : [];
  const capturers = useMemo(() => (mustCapture ? new Set(legal.map((m) => m.path[0])) : new Set()), [legal, mustCapture]);

  const commit = (path) => {
    setMoves((list) => [...list, path]);
    setSel([]);
    say("");
  };

  const tap = (sq) => {
    if (over) return;
    const piece = game.board[sq];
    if (sel.length && steps.includes(sq)) {
      const path = [...sel, sq];
      if (completedMove(legal, path)) commit(path);
      else setSel(path);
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
        say(mustCapture ? "Prise obligatoire" : "Cette pièce ne peut pas bouger");
      }
      return;
    }
    setSel([]);
  };

  const undo = () => {
    if (!moves.length && !end) return;
    setSel([]);
    say("");
    if (end) setEnd(null);
    else setMoves((list) => list.slice(0, -1));
  };

  const finishBy = async (reason) => {
    if (over) return;
    const ok =
      reason === "agreement"
        ? await askConfirm({ title: "Partie nulle ?", message: "Les deux joueurs sont d'accord pour arrêter la partie sans gagnant.", confirmLabel: "Nulle" })
        : await askConfirm({ title: `${SIDES[game.turn].plural} abandonnent ?`, message: `${SIDES[-game.turn].plural} gagnent la partie.`, confirmLabel: "Abandonner", danger: true });
    if (!ok) return;
    setSel([]);
    say("");
    setEnd({ reason });
  };

  const restart = async () => {
    if (moves.length && !over) {
      const ok = await askConfirm({ title: "Recommencer ?", message: "La partie en cours sera effacée.", confirmLabel: "Recommencer", danger: true });
      if (!ok) return;
    }
    setMoves([]);
    setEnd(null);
    setSel([]);
    say("");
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
  const result = game.result;
  const resultTitle = result ? (result.winner === 0 ? "Partie nulle" : `${SIDES[result.winner].plural} gagnent`) : "";
  const resultReason = result ? REASONS[result.reason](result.winner) : "";

  const squares = [];
  for (let sq = 0; sq < SIZE * SIZE; sq++) {
    if (!isDark(sq)) continue;
    const isStep = steps.includes(sq);
    const isSel = sel.length && (sel.length === 1 ? sel[0] === sq : false);
    const isLast = (sq === lastFrom || sq === lastTo) && !sel.length;
    squares.push(
      <div
        key={sq}
        data-sq={sq}
        data-step={isStep ? "1" : undefined}
        onClick={() => tap(sq)}
        style={{ position: "absolute", width: "10%", height: "10%", ...place(sq), background: isLast ? "#2B5A5E" : BOARD_DARK, cursor: over ? "default" : "pointer", boxShadow: isSel ? `inset 0 0 0 2px ${COLORS.amber}` : "none" }}
      >
        {isStep && <span style={{ position: "absolute", left: "34%", top: "34%", width: "32%", height: "32%", borderRadius: "50%", background: COLORS.amber, opacity: 0.9 }} />}
        {moving === sq && <span style={{ position: "absolute", left: "11%", top: "11%", width: "78%", height: "78%", borderRadius: "50%", boxSizing: "border-box", border: `2px dashed ${COLORS.inkSoft}` }} />}
      </div>
    );
  }

  return (
    <div style={{ padding: "8px 20px 28px", display: "flex", flexDirection: "column", flex: 1, overflowX: "clip" }}>
      <PageHeader onBack={onBack} />
      <div style={{ display: "flex", alignItems: "center", gap: "10px", margin: "0 0 8px 0" }}>
        <span style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "46px", height: "46px", borderRadius: "50%", background: COLORS.paperAlt, flexShrink: 0 }}>
          <CheckersDisc size={28} />
        </span>
        <h1 style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "26px", margin: 0 }}>{gameTitle}</h1>
      </div>

      <div style={{ width: "100%", maxWidth: "420px", margin: "0 auto", display: "flex", flexDirection: "column" }}>
        <SideStrip side={topSide} count={counts[topSide]} turn={game.turn} over={over} />
        <div data-checkers-board data-flipped={flipped ? "1" : "0"} style={{ position: "relative", width: "100%", aspectRatio: "1 / 1", background: BOARD_LIGHT, borderRadius: "6px", overflow: "hidden", boxShadow: `0 0 0 2px ${COLORS.paperAlt}`, touchAction: "manipulation", userSelect: "none", WebkitUserSelect: "none" }}>
          {squares}
          {shown.map(({ id, sq, value }) => {
            const at = moving === sq ? movingTo : sq;
            const side = Math.sign(value);
            const dim = jumped.includes(sq);
            const canCapture = !sel.length && capturers.has(sq);
            return (
              <div
                key={id}
                data-piece={sq}
                data-side={side === WHITE ? "white" : "black"}
                data-king={Math.abs(value) === 2 ? "1" : "0"}
                style={{
                  position: "absolute",
                  width: "10%",
                  height: "10%",
                  ...place(at),
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  pointerEvents: "none",
                  opacity: dim ? 0.3 : 1,
                  transition: reduceMotion ? "none" : "left .2s ease, top .2s ease, opacity .2s ease",
                }}
              >
                <span style={{ display: "block", width: "80%", height: "80%", borderRadius: "50%", boxShadow: canCapture ? `0 0 0 2px ${COLORS.amber}` : "none" }}>
                  <Piece side={side} king={Math.abs(value) === 2} size="100%" />
                </span>
              </div>
            );
          })}
        </div>
        <SideStrip side={bottomSide} count={counts[bottomSide]} turn={game.turn} over={over} />

        {/* La ligne d'information : une remarque courte, ou le résultat. Sa place est réservée pour que le damier ne bouge pas. */}
        <div data-checkers-info style={{ minHeight: "58px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center", marginTop: "4px" }}>
          {over ? (
            <>
              <div data-checkers-result style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "20px", color: COLORS.amber }}>{resultTitle}</div>
              <div style={{ fontSize: "12px", color: COLORS.inkSoft }}>{resultReason}</div>
            </>
          ) : (
            <div data-checkers-hint style={{ fontSize: "13px", color: COLORS.ink, minHeight: "18px" }}>{hint}</div>
          )}
        </div>

        <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: "14px", marginTop: "6px" }}>
          <RoundButton icon="skip-back" label="Annuler le dernier coup" onClick={undo} disabled={!moves.length && !end} />
          <RoundButton icon="sort" label="Retourner le damier" onClick={() => setFlipped((f) => !f)} active={flipped} />
          {over ? (
            <RoundButton icon="refresh" label="Nouvelle partie" onClick={restart} active />
          ) : (
            <>
              <RoundButton icon="peace" label="Proposer la nulle" onClick={() => finishBy("agreement")} />
              <RoundButton icon="x" label="Abandonner" onClick={() => finishBy("resign")} />
            </>
          )}
        </div>
      </div>

      <PageFooterNav onBack={onBack} />
    </div>
  );
}
