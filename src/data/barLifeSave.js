// BarLife sur le serveur (script bibamus-sql-barlife-2-terrasse-cuisine.sql) : ma partie (`bar_saves`), mes pièces ouvertes avec des Fizz (`fizz_ledger`) et l'heure du serveur.
// Chaque fonction rend null si le serveur ne répond pas (script pas lancé, réseau, visiteur) : le jeu continue alors sur l'appareil, sans ouvrir de pièce.
import { supabase } from "../supabaseClient.js";

export async function currentUserId() {
  try {
    const { data } = await supabase.auth.getSession();
    return (data && data.session && data.session.user && data.session.user.id) || null;
  } catch {
    return null;
  }
}
async function call(name, args) {
  try {
    const { data, error } = await supabase.rpc(name, args);
    if (error || !data || typeof data !== "object") {
      if (error) console.warn(`${name}:`, error.message);
      return null;
    }
    return data;
  } catch {
    return null;
  }
}
// { state (ou null), rev, rooms: ["terrace", "kitchen"], rush: { until (ms ou null), used }, balance, now }
export const loadServerBar = () => call("get_my_bar");
// { ok: true, rev } ou { ok: false, state, rev, rooms } si un autre appareil a enregistré entre-temps.
export const saveServerBar = (state, rev) => call("save_my_bar", { p_state: state, p_rev: rev });
// { ok, rooms, balance } ; ok faux = pas assez de Fizz.
// Le coup de feu (script bibamus-sql-barlife-4-coup-de-feu.sql) : { ok, rush, balance }.
export const startServerRush = () => call("start_bar_rush");
export const openServerRoom = (room) => call("open_bar_room", { p_room: room });
