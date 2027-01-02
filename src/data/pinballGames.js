// The Pinball Game en ligne : une ligne par partie (code à 6 caractères) dans `pinball_games`, table fermée, tout passe par des fonctions serveur (script bibamus-sql-jeux-24-the-pinball-game.sql ; docs/BIBAPLAY.md).
// Chacun joue ses trois billes de son côté ; à chaque bille finie, le serveur garde mon score et le nombre de billes jouées. Quand les deux ont fini, le meilleur score gagne.
// Toutes les fonctions rendent { game } (la partie vue par moi) ou { error }, un code « pinball_… ».
import { caller, watchGame } from "./onlineGames.js";
import { randomCode } from "../utils.js";

const call = caller("pinball");

// On tire un code ; s'il est déjà pris, on retente avec un autre (8 essais).
export async function createPinballGame(name) {
  let res = { error: "pinball_code_taken" };
  for (let i = 0; i < 8 && res.error === "pinball_code_taken"; i++) res = await call("create_pinball_game", { p_code: randomCode(6), p_name: name });
  return res;
}
export const joinPinballGame = (code, name) => call("join_pinball_game", { p_code: code, p_name: name });
export const getPinballGame = (code) => call("get_pinball_game", { p_code: code });
export const playPinballBall = (code, balls, score, done) => call("play_pinball_ball", { p_code: code, p_balls: balls, p_score: score, p_done: done });
export const seePinballGame = (code) => call("see_pinball_game", { p_code: code }); // j'ai vu le résultat
export const resignPinballGame = (code) => call("resign_pinball_game", { p_code: code });
export const requestPinballRematch = (code) => call("request_pinball_rematch", { p_code: code });
export const invitePinballBibax = (code, userId, name) => call("invite_pinball_bibax", { p_code: code, p_user_id: userId, p_name: name });
// Mes parties pas finies, et celles dont je n'ai pas encore vu le résultat : { games } ou { error }.
export async function myPinballGames() {
  const res = await call("my_pinball_games", {});
  return res.error ? res : { games: Array.isArray(res.game) ? res.game : [] };
}
export async function deletePinballGame(code) {
  const res = await call("delete_pinball_game", { p_code: code });
  return res.error ? res : { ok: res.game === true };
}
// La réponse à une invitation : { game } (j'entre dans la partie), { declined: true }, { gone: true } (elle n'est plus disponible) ou { error }.
export async function answerPinballInvitation(code, accept, name) {
  const res = await call("answer_pinball_invitation", { p_code: code, p_accept: accept, p_name: name });
  if (res.game && res.game.gone) return { gone: true };
  if (res.game && res.game.declined) return { declined: true };
  return res;
}
export const watchPinballGame = (code, onGame) => watchGame({ table: "pinball_games", code, get: getPinballGame }, onGame);
