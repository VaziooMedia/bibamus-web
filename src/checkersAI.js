// ============================================================
// BibaPlay : The Checkers Game, l'ordinateur (calcul pur, sans écran).
// Il joue avec le moteur de règles de checkers.js (mêmes coups permis, même prise obligatoire et majoritaire). Au « mode suicide » (qui perd gagne) il cherche à perdre ses pièces : celui qui ne peut plus jouer gagne.
// Recherche « négamax » avec élagage alpha-bêta, approfondie coup après coup tant que le temps le permet,
// prolongée quand une prise est obligatoire (on ne s'arrête pas au milieu d'un échange).
// Trois niveaux : « easy » (Facile), « medium » (Moyen), « hard » (Difficile).
// ============================================================

import { WHITE, SIZE, rowOf, colOf, legalMoves, applyMoveToBoard } from "./checkers.js";

export const LEVELS = ["easy", "medium", "hard"];
export const LEVEL_NAMES = { easy: "Facile", medium: "Moyen", hard: "Difficile" };

// Les réglages de chaque niveau :
// - maxDepth : profondeur de recherche au plus (en coups de chaque camp) ;
// - timeMs : le temps de réflexion au plus (la recherche s'arrête là et garde le meilleur coup trouvé) ;
// - margin : l'ordinateur choisit au hasard parmi les coups qui valent au plus `margin` de moins que le meilleur (de la variété, et des faiblesses) ;
// - blunder : la part des coups joués tout à fait au hasard.
const PARAMS = {
  easy: { maxDepth: 2, timeMs: 80, margin: 160, blunder: 0.2 },
  medium: { maxDepth: 4, timeMs: 350, margin: 25, blunder: 0 },
  hard: { maxDepth: 12, timeMs: 1100, margin: 0, blunder: 0 },
};

const MAN = 100;
const KING = 330;
const MATE = 100000;
const INF = 1e9;

// Le score du damier pour `side` au mode suicide : seule compte la matière, à l'envers (avoir moins de pièces que l'autre est mieux ; une dame, difficile à perdre, pèse plus).
function evaluateSuicide(board, side) {
  let score = 0;
  for (let sq = 0; sq < SIZE * SIZE; sq++) {
    const p = board[sq];
    if (!p) continue;
    const v = p === 2 || p === -2 ? KING : MAN;
    score += (p > 0 ? WHITE : -WHITE) === side ? -v : v;
  }
  return score;
}

// Le score du damier pour `side` (positif : il est mieux placé). Les pions valent 100, les dames 330 ; un petit bonus pour l'avancée, le centre et la rangée de départ.
export function evaluate(board, side) {
  let score = 0;
  for (let sq = 0; sq < SIZE * SIZE; sq++) {
    const p = board[sq];
    if (!p) continue;
    const owner = p > 0 ? WHITE : -WHITE;
    const r = rowOf(sq);
    const c = colOf(sq);
    let v;
    if (p === 2 || p === -2) {
      v = KING;
      if (c >= 2 && c <= 7 && r >= 2 && r <= 7) v += 6; // une dame au centre
    } else {
      const advance = owner === WHITE ? SIZE - 1 - r : r; // 0 (départ) à 9 (case de promotion)
      v = MAN + advance * 3;
      if (advance >= 8) v += 12; // à une case de la dame
      if (c >= 3 && c <= 6 && r >= 3 && r <= 6) v += 4; // le centre
      if (advance === 0) v += 5; // la rangée de départ garde l'arrière
      if (c === 0 || c === SIZE - 1) v -= 2; // le bord
    }
    score += owner === side ? v : -v;
  }
  return score;
}

function search(ctx, board, side, depth, alpha, beta, ply, ext) {
  if ((++ctx.nodes & 511) === 0 && Date.now() > ctx.deadline) ctx.timeout = true;
  if (ctx.timeout) return 0;
  const moves = legalMoves(board, side, ctx.rules);
  if (moves.length === 0) return ctx.rules.suicide ? MATE - ply : -(MATE - ply); // celui qui ne peut plus jouer a perdu (au mode suicide : gagné)
  if (depth <= 0) {
    // une prise obligatoire : on regarde la suite de l'échange avant de juger (au plus 3 prolongations)
    if (moves[0].captured.length > 0 && ext < 3) {
      depth = 1;
      ext++;
    } else {
      return ctx.rules.suicide ? evaluateSuicide(board, side) : evaluate(board, side);
    }
  }
  let best = -INF;
  for (const m of moves) {
    const score = -search(ctx, applyMoveToBoard(board, m), -side, depth - 1, -beta, -alpha, ply + 1, ext);
    if (ctx.timeout) return 0;
    if (score > best) best = score;
    if (best > alpha) alpha = best;
    if (alpha >= beta) break;
  }
  return best;
}

function shuffle(list, rng) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Le coup choisi (un des coups de `legalMoves(board, side)`), ou null s'il n'y en a pas.
// `options` : { level, rng (tire un nombre entre 0 et 1, pour les essais), timeMs, maxDepth, mandatory (faux : la prise est facultative, il peut la refuser), suicide (vrai : qui perd gagne) }.
export function chooseMove(board, side, options = {}) {
  const level = LEVELS.includes(options.level) ? options.level : "medium";
  const rng = options.rng || Math.random;
  const p = { ...PARAMS[level] };
  if (options.timeMs !== undefined) p.timeMs = options.timeMs;
  if (options.maxDepth !== undefined) p.maxDepth = options.maxDepth;
  if (options.margin !== undefined) p.margin = options.margin;
  if (options.blunder !== undefined) p.blunder = options.blunder;

  const rules = { mandatory: options.mandatory !== false, suicide: !!options.suicide };
  const moves = legalMoves(board, side, rules);
  if (moves.length === 0) return null;
  if (moves.length === 1) return moves[0]; // un coup forcé : inutile de réfléchir
  if (p.blunder > 0 && rng() < p.blunder) return moves[Math.floor(rng() * moves.length)];

  const ordered = shuffle(moves, rng); // les égalités se départagent au hasard
  const ctx = { nodes: 0, timeout: false, deadline: Date.now() + p.timeMs, rules };
  let scored = null; // les scores exacts de la dernière profondeur terminée : [{ move, score }]
  for (let depth = 1; depth <= p.maxDepth; depth++) {
    const round = [];
    let alpha = -INF;
    for (const m of ordered) {
      // avec une marge, on veut le score exact de chaque coup ; sans marge, on élague, mais en gardant exacts les coups à égalité avec le meilleur
      const window = p.margin > 0 ? -INF : alpha - 1;
      const score = -search(ctx, applyMoveToBoard(board, m), -side, depth - 1, -INF, -window, 1, 0);
      if (ctx.timeout) break;
      round.push({ move: m, score });
      if (score > alpha) alpha = score;
    }
    if (ctx.timeout) break;
    scored = round;
    // le meilleur coup d'abord au tour suivant (l'élagage y gagne beaucoup)
    ordered.sort((a, b) => scored.find((s) => s.move === b).score - scored.find((s) => s.move === a).score);
    if (scored[0] && Math.abs(Math.max(...scored.map((s) => s.score))) >= MATE - 100) break; // une victoire ou une défaite en vue : inutile d'aller plus loin
  }
  if (!scored) return ordered[0];
  const top = Math.max(...scored.map((s) => s.score));
  const candidates = scored.filter((s) => s.score >= top - p.margin);
  return candidates[Math.floor(rng() * candidates.length)].move;
}

// Le score de la position pour le camp qui a le trait (`turn`), après une courte recherche.
export function judge(board, turn, depth = 3, rules = {}) {
  const ctx = { nodes: 0, timeout: false, deadline: Date.now() + 300, rules };
  return search(ctx, board, turn, depth, -INF, INF, 0, 0);
}

// L'ordinateur (`cpuSide`) accepte-t-il la nulle qu'on lui propose ? Facile : toujours ; Moyen et Difficile : seulement si la position ne lui est pas favorable.
export function acceptsDraw(board, turn, cpuSide, level, rules = {}) {
  if (level === "easy") return true;
  const score = judge(board, turn, 3, rules) * (turn === cpuSide ? 1 : -1);
  return score <= (level === "hard" ? 20 : 40);
}
