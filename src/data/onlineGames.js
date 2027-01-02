// Ce que les jeux en ligne de BibaPlay ont en commun (The Checkers Game, Dart Fever) : appeler une fonction du serveur et écouter une partie en direct.
import { supabase } from "../supabaseClient.js";

// `caller("darts")` : rend { game } ou { error } ; l'erreur est un code « darts_… » que l'écran traduit, ou « darts_network ».
export const caller = (prefix) => async (fn, args) => {
  try {
    const { data, error } = await supabase.rpc(fn, args);
    if (!error) return { game: data ?? null };
    const known = String(error.message || "").match(new RegExp(`${prefix}_[a-z_]+`));
    if (!known) console.error(prefix, error);
    return { error: known ? known[0] : `${prefix}_network` };
  } catch (e) {
    console.error(prefix, e);
    return { error: `${prefix}_network` };
  }
};

// Écoute en direct. Realtime ne sert que de déclencheur : à chaque événement on relit la partie via
// sa fonction serveur (le contenu d'un événement peut être incomplet pour les gros champs). Filet de
// sécurité : relecture toutes les 8 s et au retour sur l'app (téléphone verrouillé, réseau coupé).
// `onGame` reçoit la vue à jour, ou null si la partie n'existe plus. Rend une fonction d'arrêt.
// `table` : la table écoutée ; `get(code)` : la relecture.
export function watchGame({ table, code, get }, onGame) {
  let stopped = false;
  let inFlight = false;
  let again = false;
  const refresh = async () => {
    if (stopped) return;
    if (inFlight) { again = true; return; }
    inFlight = true;
    try {
      const res = await get(code);
      if (!stopped && !res.error) onGame(res.game); // null : la partie n'existe plus (supprimée par l'autre joueur)
    } finally {
      inFlight = false;
      if (again && !stopped) { again = false; refresh(); }
    }
  };
  const channel = supabase
    .channel(`${table}-${code}`)
    .on("postgres_changes", { event: "*", schema: "public", table, filter: `code=eq.${code}` }, refresh)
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
