// ============================================================
// Accès aux parties de dames en ligne (The Checkers Game, mode « En ligne »).
//
// Une ligne par partie (clé = code à 6 caractères) dans checkers_games. La table est fermée : tout
// passe par des fonctions serveur (voir docs/BIBAPLAY.md, scripts SQL donnés dans le chat et lancés
// à la main dans Supabase). Le serveur ne rejoue pas les règles des dames : il vérifie qui joue,
// à quel tour et sur quel nombre de coups, les deux téléphones vérifient la légalité.
//
// Toutes les fonctions rendent { game } (la vue de la partie vue par moi) ou { error } avec un code
// « checkers_… » que l'écran traduit en texte. Aucun identifiant de compte n'est exposé : la vue dit
// seulement si je suis l'hôte (« host ») ou l'invité (« guest »).
// ============================================================

import { supabase } from "../supabaseClient.js";
import { randomCode } from "../utils.js";

const toResult = ({ data, error }) => {
  if (error) {
    const known = String(error.message || "").match(/checkers_[a-z_]+/);
    if (!known) console.error("checkersGames:", error);
    return { error: known ? known[0] : "checkers_network" };
  }
  return { game: data ?? null };
};

const call = async (fn, args) => {
  try {
    return toResult(await supabase.rpc(fn, args));
  } catch (e) {
    console.error("checkersGames:", e);
    return { error: "checkers_network" };
  }
};

// Création : on tire un code, le serveur refuse s'il est déjà pris, on retente avec un autre (8 essais).
export async function createCheckersGame(name) {
  for (let attempt = 0; attempt < 8; attempt++) {
    const res = await call("create_checkers_game", { p_code: randomCode(6), p_name: name });
    if (res.error !== "checkers_code_taken") return res;
  }
  return { error: "checkers_code_taken" };
}

export const joinCheckersGame = (code, name) => call("join_checkers_game", { p_code: code, p_name: name });
export const getCheckersGame = (code) => call("get_checkers_game", { p_code: code });
export const setCheckersRules = (code, rules) => call("set_checkers_rules", { p_code: code, p_rules: rules });
export const setCheckersReady = (code, ready) => call("set_checkers_ready", { p_code: code, p_ready: ready });
export const playCheckersMove = (code, expectedLen, path) => call("play_checkers_move", { p_code: code, p_expected_len: expectedLen, p_path: path });
export const offerCheckersDraw = (code) => call("offer_checkers_draw", { p_code: code });
export const answerCheckersDraw = (code, accept) => call("answer_checkers_draw", { p_code: code, p_accept: accept });
export const resignCheckersGame = (code) => call("resign_checkers_game", { p_code: code });
export const reportCheckersResult = (code, reason, winner) => call("report_checkers_result", { p_code: code, p_reason: reason, p_winner: winner });
// La revanche (partie finie) : l'un propose, l'autre accepte et la nouvelle partie démarre (mêmes joueurs, mêmes règles, nouveau tirage) ; son code arrive dans `next_code` de la partie finie.
export const requestCheckersRematch = (code) => call("request_checkers_rematch", { p_code: code });
export const declineCheckersRematch = (code) => call("decline_checkers_rematch", { p_code: code });

// L'invitation directe d'un Bibax (salle d'attente). L'hôte invite un de ses Bibax confirmés : celui-ci reçoit une ligne dans le centre de notifications (Accepter / Refuser).
// Rend { game } (la vue de l'hôte : `invite_name` et `invite_status`, « pending » ou « declined ») ou { error }.
export const inviteCheckersBibax = (code, userId, name) => call("invite_checkers_bibax", { p_code: code, p_user_id: userId, p_name: name });

// La réponse de la personne invitée. Rend { game } (accepter : la vue de la partie, où l'on entre), { declined: true } (refuser), { gone: true } (la partie n'existe plus, est déjà complète ou l'invitation a été remplacée) ou { error }.
export async function answerCheckersInvitation(code, accept, name) {
  const res = await call("answer_checkers_invitation", { p_code: code, p_accept: accept, p_name: name });
  if (res.error) return { error: res.error };
  if (res.game && res.game.gone) return { gone: true };
  if (res.game && res.game.declined) return { declined: true };
  return { game: res.game };
}

// Mes parties pas finies (reprise). Rend { games: [...] }.
export async function myCheckersGames() {
  const res = await call("my_checkers_games", {});
  if (res.error) return { error: res.error };
  return { games: Array.isArray(res.game) ? res.game : [] };
}

// Supprimer une partie en attente, en réglage ou terminée (pas une partie en cours). Rend { ok } ou { error }.
export async function deleteCheckersGame(code) {
  const res = await call("delete_checkers_game", { p_code: code });
  return res.error ? { error: res.error } : { ok: res.game === true };
}

// Écoute en direct. Realtime ne sert que de déclencheur : à chaque événement on relit la partie via
// get_checkers_game (le contenu d'un événement peut être incomplet pour les gros champs). Filet de
// sécurité : relecture toutes les 8 s et au retour sur l'app (téléphone verrouillé, réseau coupé).
// `onGame` reçoit la vue à jour, ou null si la partie n'existe plus. Rend une fonction d'arrêt.
export function watchCheckersGame(code, onGame) {
  let stopped = false;
  let inFlight = false;
  let again = false;
  const refresh = async () => {
    if (stopped) return;
    if (inFlight) { again = true; return; }
    inFlight = true;
    try {
      const res = await getCheckersGame(code);
      if (!stopped && !res.error) onGame(res.game); // null : la partie n'existe plus (supprimée par l'autre joueur)
    } finally {
      inFlight = false;
      if (again && !stopped) { again = false; refresh(); }
    }
  };
  const channel = supabase
    .channel(`checkers-${code}`)
    .on("postgres_changes", { event: "*", schema: "public", table: "checkers_games", filter: `code=eq.${code}` }, refresh)
    .subscribe();
  const timer = setInterval(refresh, 8000);
  const onVisible = () => { if (document.visibilityState === "visible") refresh(); };
  document.addEventListener("visibilitychange", onVisible);
  window.addEventListener("focus", refresh);
  window.addEventListener("online", refresh);
  return () => {
    stopped = true;
    clearInterval(timer);
    document.removeEventListener("visibilitychange", onVisible);
    window.removeEventListener("focus", refresh);
    window.removeEventListener("online", refresh);
    supabase.removeChannel(channel);
  };
}
