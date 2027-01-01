// BarLife sur le serveur : ma partie (`bar_saves`), ma société côté portefeuille privé (`bar_companies`) et l'heure du serveur.
// Chaque fonction rend null si le serveur ne répond pas (script pas lancé, réseau, visiteur) : le jeu continue alors sur l'appareil, sans pouvoir ouvrir de bar.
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
// { state (ou null), rev, company: { opened, debt, dividends, taken }, balance, now }
export const loadServerBar = () => call("get_my_bar");
// { ok: true, rev } ou { ok: false, state, rev } si un autre appareil a enregistré entre-temps.
export const saveServerBar = (state, rev) => call("save_my_bar", { p_state: state, p_rev: rev });
// La société (script bibamus-sql-fizz-6-societe.sql). Chacune rend { ok, why, company, balance } : tout ce qui touche au portefeuille privé se calcule sur le serveur.
export const openServerCompany = (number, own) => call("open_bar_company", { p_number: number, p_own: own });
export const repayServerLoan = (amount) => call("repay_bar_loan", { p_amount: amount });
export const takeServerDividend = () => call("take_bar_dividend");
