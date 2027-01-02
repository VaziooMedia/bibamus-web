// The Pool Game en ligne : une ligne par partie (code à 6 caractères) dans `pool_games`, table fermée, tout passe par des fonctions serveur (script bibamus-sql-jeux-23-the-pool-game.sql ; docs/BIBAPLAY.md).
// Seul le coup est enregistré (src/pool.js, `pack`) ; les deux téléphones font rouler les mêmes billes. Le serveur vérifie qui joue et quand.
// Toutes les fonctions rendent { game } (la partie vue par moi) ou { error }, un code « pool_… ».
import { caller, watchGame } from "./onlineGames.js";
import { randomCode } from "../utils.js";

const call = caller("pool");

// On tire un code ; s'il est déjà pris, on retente avec un autre (8 essais).
export async function createPoolGame(name) {
  let res = { error: "pool_code_taken" };
  for (let i = 0; i < 8 && res.error === "pool_code_taken"; i++) res = await call("create_pool_game", { p_code: randomCode(6), p_name: name });
  return res;
}
export const joinPoolGame = (code, name) => call("join_pool_game", { p_code: code, p_name: name });
export const getPoolGame = (code) => call("get_pool_game", { p_code: code });
export const playPoolShot = (code, expected, shot, again, winner) => call("play_pool_shot", { p_code: code, p_expected: expected, p_shot: shot, p_again: again, p_winner: winner });
export const resignPoolGame = (code) => call("resign_pool_game", { p_code: code });
export const requestPoolRematch = (code) => call("request_pool_rematch", { p_code: code });
export const invitePoolBibax = (code, userId, name) => call("invite_pool_bibax", { p_code: code, p_user_id: userId, p_name: name });
// Mes parties pas finies : { games } ou { error }.
export async function myPoolGames() {
  const res = await call("my_pool_games", {});
  return res.error ? res : { games: Array.isArray(res.game) ? res.game : [] };
}
export async function deletePoolGame(code) {
  const res = await call("delete_pool_game", { p_code: code });
  return res.error ? res : { ok: res.game === true };
}
// La réponse à une invitation : { game } (j'entre dans la partie), { declined: true }, { gone: true } (elle n'est plus disponible) ou { error }.
export async function answerPoolInvitation(code, accept, name) {
  const res = await call("answer_pool_invitation", { p_code: code, p_accept: accept, p_name: name });
  if (res.game && res.game.gone) return { gone: true };
  if (res.game && res.game.declined) return { declined: true };
  return res;
}
export const watchPoolGame = (code, onGame) => watchGame({ table: "pool_games", code, get: getPoolGame }, onGame);
