// Dart Fever en ligne : une ligne par partie (code à 6 caractères) dans `darts_games`, table fermée, tout passe par des fonctions serveur (script bibamus-sql-jeux-21-dart-fever-en-ligne.sql ; docs/BIBAPLAY.md).
// Chaque fléchette est enregistrée dès qu'elle est lancée. Le serveur vérifie qui joue et quand ; les deux téléphones comptent les points à partir des mêmes fléchettes.
// Toutes les fonctions rendent { game } (la partie vue par moi) ou { error }, un code « darts_… ».
import { caller, watchGame } from "./onlineGames.js";
import { randomCode } from "../utils.js";

const call = caller("darts");

// On tire un code ; s'il est déjà pris, on retente avec un autre (8 essais).
export async function createDartsGame(name, game) {
  let res = { error: "darts_code_taken" };
  for (let i = 0; i < 8 && res.error === "darts_code_taken"; i++) res = await call("create_darts_game", { p_code: randomCode(6), p_name: name, p_game: game });
  return res;
}
export const joinDartsGame = (code, name) => call("join_darts_game", { p_code: code, p_name: name });
export const getDartsGame = (code) => call("get_darts_game", { p_code: code });
export const throwDart = (code, expected, { x, y, end, won }) => call("throw_dart", { p_code: code, p_expected: expected, p_x: x, p_y: y, p_end: end, p_won: won });
export const resignDartsGame = (code) => call("resign_darts_game", { p_code: code });
export const requestDartsRematch = (code) => call("request_darts_rematch", { p_code: code });
export const inviteDartsBibax = (code, userId, name) => call("invite_darts_bibax", { p_code: code, p_user_id: userId, p_name: name });
// Mes parties pas finies : { games } ou { error }.
export async function myDartsGames() {
  const res = await call("my_darts_games", {});
  return res.error ? res : { games: Array.isArray(res.game) ? res.game : [] };
}
export async function deleteDartsGame(code) {
  const res = await call("delete_darts_game", { p_code: code });
  return res.error ? res : { ok: res.game === true };
}
// La réponse à une invitation : { game } (j'entre dans la partie), { declined: true }, { gone: true } (elle n'est plus disponible) ou { error }.
export async function answerDartsInvitation(code, accept, name) {
  const res = await call("answer_darts_invitation", { p_code: code, p_accept: accept, p_name: name });
  if (res.game && res.game.gone) return { gone: true };
  if (res.game && res.game.declined) return { declined: true };
  return res;
}
export const watchDartsGame = (code, onGame) => watchGame({ table: "darts_games", code, get: getDartsGame }, onGame);
