// ============================================================
// The Checkers Game (BibaPlay) : le moteur de règles des dames internationales, sur un damier de 10 × 10.
// Calcul pur, sans écran : l'écran (CheckersScreen.jsx) s'en sert, et les tests aussi.
//
// Le damier : 100 cases numérotées de 0 à 99, ligne par ligne depuis le haut gauche (case = ligne × 10 + colonne). On ne joue que sur les cases foncées, celles où
// ligne + colonne est impaire (la case en bas à gauche est foncée). Les Blancs sont en bas et montent ; les Noirs sont en haut et descendent.
// Une case : 0 = vide, 1 = pion blanc, 2 = dame blanche, -1 = pion noir, -2 = dame noire.
//
// Les règles (dames internationales) :
//   - un pion avance d'une case en diagonale, vers l'avant ; une dame (« volante ») glisse d'autant de cases qu'elle veut en diagonale, dans les quatre sens ;
//   - la prise est OBLIGATOIRE ; un pion prend en avant et en arrière ; une dame prend de loin (une seule pièce adverse sur sa ligne, puis elle se pose sur n'importe
//     quelle case vide juste derrière) ;
//   - la prise est MAJORITAIRE : si plusieurs suites de prises sont possibles, on doit jouer celle qui prend le plus de pièces (pions et dames comptent pour une) ;
//   - les pièces prises ne sont retirées qu'à la fin de la rafle : on ne peut pas sauter deux fois la même pièce, et une pièce prise bloque le passage jusqu'à la fin ;
//   - un pion qui arrive sur la dernière ligne devient dame, SEULEMENT s'il s'y arrête ; s'il la traverse en prenant et repart, il reste pion ;
//   - perd celui qui ne peut plus jouer (plus de pièce, ou pièces bloquées).
// Nulle : par accord (décidé dans l'écran) ; et, SI LES JOUEURS LE VEULENT (réglages de l'écran, voir drawReason), par triple répétition de la même position avec le même camp
// au trait, et après 25 coups de chaque camp joués avec des dames seulement, sans prise ni coup de pion (50 demi-coups d'affilée). Ces deux nulles se calculent sur la position
// présente (drawReason), pas à chaque coup : on peut les allumer ou les éteindre en cours de partie.
// ============================================================

export const WHITE = 1;
export const BLACK = -1;
export const SIZE = 10;
export const KING_MOVES_LIMIT = 50; // demi-coups d'affilée, avec des dames seulement et sans prise, après lesquels la partie est nulle
export const REPETITION_LIMIT = 3; // nombre de fois la même position (même camp au trait) après lequel la partie est nulle

const DIRS = [
  [-1, -1],
  [-1, 1],
  [1, -1],
  [1, 1],
];

export const rowOf = (sq) => Math.floor(sq / SIZE);
export const colOf = (sq) => sq % SIZE;
export const isDark = (sq) => (rowOf(sq) + colOf(sq)) % 2 === 1;
const inside = (r, c) => r >= 0 && r < SIZE && c >= 0 && c < SIZE;
const sideOf = (piece) => (piece > 0 ? WHITE : piece < 0 ? BLACK : 0);
const isKing = (piece) => piece === 2 || piece === -2;

// Le numéro officiel (1 à 50) d'une case foncée, comme dans les notations de parties : de 1 en haut à gauche (côté des Noirs) à 50 en bas à droite.
export function officialNumber(sq) {
  const r = rowOf(sq);
  const c = colOf(sq);
  return r * 5 + Math.floor(c / 2) + 1;
}

// Le damier de départ : 20 pions noirs sur les quatre premières lignes, 20 pions blancs sur les quatre dernières, deux lignes vides au milieu.
export function initialBoard() {
  const board = new Array(SIZE * SIZE).fill(0);
  for (let sq = 0; sq < SIZE * SIZE; sq++) {
    if (!isDark(sq)) continue;
    const r = rowOf(sq);
    if (r <= 3) board[sq] = BLACK;
    else if (r >= 6) board[sq] = WHITE;
  }
  return board;
}

// Les rafles d'une pièce : toutes les suites de prises complètes (qu'on ne peut pas prolonger), chacune { path: [départ, atterrissage1, atterrissage2, …], captured: [cases prises] }.
// Le chemin (les atterrissages) suffit à retrouver les pièces prises : chaque saut est une ligne droite avec une seule pièce adverse dessus.
function capturesFrom(board, from) {
  const piece = board[from];
  const side = sideOf(piece);
  const king = isKing(piece);
  const results = [];
  const work = board.slice();
  work[from] = 0; // la pièce qui joue a quitté sa case : une dame peut repasser dessus
  const taken = new Set();
  const path = [from];
  const takenList = [];

  const visit = (pos) => {
    let extended = false;
    const r0 = rowOf(pos);
    const c0 = colOf(pos);
    for (const [dr, dc] of DIRS) {
      let r = r0 + dr;
      let c = c0 + dc;
      if (king) {
        while (inside(r, c) && work[r * SIZE + c] === 0) {
          r += dr;
          c += dc;
        }
      }
      if (!inside(r, c)) continue;
      const victim = r * SIZE + c;
      if (sideOf(work[victim]) !== -side || taken.has(victim)) continue;
      // La pièce adverse est là : on atterrit sur la ou les cases vides juste derrière (une seule pour un pion).
      let lr = r + dr;
      let lc = c + dc;
      while (inside(lr, lc) && work[lr * SIZE + lc] === 0) {
        extended = true;
        const land = lr * SIZE + lc;
        taken.add(victim);
        takenList.push(victim);
        path.push(land);
        visit(land);
        path.pop();
        takenList.pop();
        taken.delete(victim);
        if (!king) break;
        lr += dr;
        lc += dc;
      }
    }
    if (!extended && path.length > 1) results.push({ path: path.slice(), captured: takenList.slice() });
  };
  visit(from);
  return results;
}

// Les coups simples d'une pièce (sans prise) : { path: [départ, arrivée], captured: [] }.
function quietFrom(board, from) {
  const piece = board[from];
  const king = isKing(piece);
  const side = sideOf(piece);
  const moves = [];
  const r0 = rowOf(from);
  const c0 = colOf(from);
  for (const [dr, dc] of DIRS) {
    if (!king && dr !== -side) continue; // un pion n'avance que vers l'avant : les Blancs vers le haut (ligne qui diminue), les Noirs vers le bas
    let r = r0 + dr;
    let c = c0 + dc;
    while (inside(r, c) && board[r * SIZE + c] === 0) {
      moves.push({ path: [from, r * SIZE + c], captured: [] });
      if (!king) break;
      r += dr;
      c += dc;
    }
  }
  return moves;
}

// Tous les coups permis à un camp : s'il y a des prises, seulement les rafles qui prennent le plus de pièces ; sinon les coups simples.
// `options.mandatory` (vrai d'avance) : à `false`, la prise est facultative : on peut jouer un coup simple même quand une prise existe, et choisir n'importe quelle rafle
// (pas forcément celle qui prend le plus) ; une rafle commencée va toujours jusqu'au bout. Les prises sont données d'abord, puis les coups simples.
export function legalMoves(board, side, options = {}) {
  const mandatory = options.mandatory !== false;
  let best = 0;
  let captures = [];
  for (let sq = 0; sq < SIZE * SIZE; sq++) {
    if (sideOf(board[sq]) !== side) continue;
    for (const m of capturesFrom(board, sq)) {
      if (!mandatory) {
        captures.push(m);
      } else if (m.captured.length > best) {
        best = m.captured.length;
        captures = [m];
      } else if (m.captured.length === best) {
        captures.push(m);
      }
    }
  }
  if (mandatory && captures.length) return captures;
  const quiet = captures.slice();
  for (let sq = 0; sq < SIZE * SIZE; sq++) {
    if (sideOf(board[sq]) !== side) continue;
    quiet.push(...quietFrom(board, sq));
  }
  return quiet; // (prise facultative : les prises d'abord, puis les coups simples)
}

// Le damier après un coup. Un pion qui S'ARRÊTE sur la dernière ligne devient dame.
export function applyMoveToBoard(board, move) {
  const next = board.slice();
  const from = move.path[0];
  const to = move.path[move.path.length - 1];
  let piece = next[from];
  next[from] = 0;
  for (const sq of move.captured) next[sq] = 0;
  if (piece === WHITE && rowOf(to) === 0) piece = 2;
  else if (piece === BLACK && rowOf(to) === SIZE - 1) piece = -2;
  next[to] = piece;
  return next;
}

// Pour l'écran : parmi les coups permis, ceux qui commencent par le chemin déjà tracé (`prefix` : départ puis atterrissages choisis jusque-là).
export function movesStartingWith(moves, prefix) {
  return moves.filter((m) => m.path.length >= prefix.length && prefix.every((sq, i) => m.path[i] === sq));
}

// Les cases où l'on peut aller ensuite, quand le chemin déjà tracé est `prefix`.
export function nextSteps(moves, prefix) {
  const out = new Set();
  for (const m of movesStartingWith(moves, prefix)) if (m.path.length > prefix.length) out.add(m.path[prefix.length]);
  return [...out];
}

// Le coup complet qui correspond exactement au chemin tracé, ou null.
export function completedMove(moves, prefix) {
  return moves.find((m) => m.path.length === prefix.length && m.path.every((sq, i) => sq === prefix[i])) || null;
}

// ---------------------------------------------------------------- La partie

const positionKey = (board, turn) => `${turn}:${board.join(",")}`;

// Une partie neuve : les Blancs commencent. `options.suicide` (« qui perd gagne ») : celui qui n'a plus de pièce ou ne peut plus jouer GAGNE ; les coups permis ne changent pas, seul le résultat est inversé.
export function newGame(options = {}) {
  const board = initialBoard();
  return {
    board,
    turn: WHITE,
    kingMoves: 0, // demi-coups d'affilée joués par des dames, sans prise
    seen: { [positionKey(board, WHITE)]: 1 },
    lastMove: null,
    suicide: !!options.suicide,
    result: null, // null | { winner: 1 | -1 | 0, reason: "blocked" | "agreement" | "resign" } ; les nulles automatiques sont calculées à part (drawReason)
  };
}

// Le résultat quand c'est à `turn` de jouer sur `board` (null si la partie continue).
function outcomeFor(board, turn, suicide) {
  if (legalMoves(board, turn).length === 0) return { winner: suicide ? turn : -turn, reason: "blocked" }; // (qui perd gagne : celui qui ne peut plus jouer gagne)
  return null;
}

// La partie après un coup (un coup complet de `legalMoves`). Rend un nouvel objet : l'ancien n'est pas modifié (on s'en sert pour annuler).
export function playMove(game, move) {
  const mover = game.turn;
  const piece = game.board[move.path[0]];
  const board = applyMoveToBoard(game.board, move);
  const turn = -mover;
  const kingOnly = isKing(piece) && move.captured.length === 0;
  const kingMoves = kingOnly ? game.kingMoves + 1 : 0;
  const key = positionKey(board, turn);
  const seen = { ...game.seen, [key]: (game.seen[key] || 0) + 1 };
  return { board, turn, kingMoves, seen, lastMove: move, suicide: !!game.suicide, result: outcomeFor(board, turn, game.suicide) };
}

// Les nulles automatiques, sur la position présente : { winner: 0, reason: "repetition" | "kings" } ou null. `options.repetition` et `options.kings` (vrais d'avance ; `false` les éteint).
export function drawReason(game, options = {}) {
  if (game.result) return null;
  if (options.repetition !== false && (game.seen[positionKey(game.board, game.turn)] || 0) >= REPETITION_LIMIT) return { winner: 0, reason: "repetition" };
  if (options.kings !== false && game.kingMoves >= KING_MOVES_LIMIT) return { winner: 0, reason: "kings" };
  return null;
}

// Fin de partie décidée par les joueurs : nulle par accord, ou abandon du camp qui était au trait.
export function endGame(game, reason) {
  if (game.result) return game;
  if (reason === "agreement") return { ...game, result: { winner: 0, reason } };
  if (reason === "resign") return { ...game, result: { winner: -game.turn, reason } };
  return game;
}

export function countPieces(board, side) {
  let men = 0;
  let kings = 0;
  for (const p of board) {
    if (sideOf(p) !== side) continue;
    if (isKing(p)) kings++;
    else men++;
  }
  return { men, kings, total: men + kings };
}

// Le nombre de coups jouables depuis une position, à une profondeur donnée (pour vérifier le moteur contre les valeurs connues des dames internationales).
export function perft(board, side, depth, options = {}) {
  if (depth === 0) return 1;
  const moves = legalMoves(board, side, options);
  if (depth === 1) return moves.length;
  let total = 0;
  for (const m of moves) total += perft(applyMoveToBoard(board, m), -side, depth - 1, options);
  return total;
}
