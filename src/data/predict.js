// Predict (BibaPlay) : pronostics gratuits sur de vrais matchs et défis entre Bibax, sans mise (script bibamus-sql-jeux-12-predict.sql ; règles dans docs/BIBAPLAY.md).
// Chaque fonction rend { view } (tout l'écran à jour) ou { error : un texte à montrer }. Le serveur garde les matchs, ferme les pronostics au coup d'envoi et paie.
import { supabase } from "../supabaseClient.js";

const OFFLINE = "Connexion impossible.\nRéessaie dans un instant.";
const ERRORS = {
  predict_closed: "Trop tard, le match a commencé.",
  predict_invalid: "Ce score ne va pas avec ton pronostic.",
  predict_friend: "Tu ne peux défier que tes Bibax.",
  predict_pick: "Donne d'abord ton pronostic.",
  predict_limit: "Tu as déjà lancé 10 défis aujourd'hui.",
  predict_twice: "Vous avez déjà un défi sur ce match.",
};
async function call(name, args) {
  try {
    const { data, error } = await supabase.rpc(name, args);
    if (!error && data) return { view: data };
    const code = String((error && error.message) || "").match(/predict_(closed|invalid|friend|pick|limit|twice)/);
    if (!code) console.warn(`${name}:`, error && error.message);
    return { error: (code && ERRORS[code[0]]) || OFFLINE };
  } catch {
    return { error: OFFLINE };
  }
}
// L'écart à la fin d'un match de handball (script bibamus-sql-jeux-15-handball.sql).
export const GAPS = ["1 à 3", "4 à 6", "7 et +"];
export const predictApi = {
  load: () => call("get_my_predict"),
  // `guess` : le score exact (foot) ; `gap` : l'écart (handball), 0 à 2, voir GAPS.
  pick: (match, pick, guess, gap = null) => call("predict_pick", { p_match: match, p_pick: pick, p_home: guess ? guess[0] : null, p_away: guess ? guess[1] : null, ...(gap === null ? null : { p_gap: gap }) }),
  challenge: (match, user) => call("predict_challenge", { p_match: match, p_user: user }),
  answer: (duel, accept) => call("predict_answer", { p_duel: duel, p_accept: accept }),
};
