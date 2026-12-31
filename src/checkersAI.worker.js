// Le calcul de l'ordinateur, dans un « worker » (un fil à part) pour que l'écran ne se fige pas pendant qu'il réfléchit.
import { chooseMove } from "./checkersAI.js";

self.onmessage = (e) => {
  const { id, board, side, level, mandatory, suicide } = e.data;
  let move = null;
  try {
    move = chooseMove(board, side, { level, mandatory, suicide });
  } catch {
    move = null;
  }
  self.postMessage({ id, move });
};
