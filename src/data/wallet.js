// Le portefeuille de BibaPlay (Fizz) : fonction `get_my_wallet` (script bibamus-sql-fizz-1-portefeuille.sql, règles dans docs/JEU-DU-BAR.md).
// La fonction inscrit d'abord les nouveaux gains (checks, notes, fiches validées), puis rend le solde, la journée et les mouvements.
import { supabase } from "../supabaseClient.js";
import { collectionName } from "./barLifeMenu.js";

// Rend { balance, today, cap, entries: [{ id, amount, reason, title, at }] }, ou null si la lecture échoue (script pas lancé, réseau, visiteur).
export async function loadMyWallet({ limit = 50, offset = 0 } = {}) {
  const { data, error } = await supabase.rpc("get_my_wallet", { p_limit: limit, p_offset: offset });
  if (error || !data || typeof data !== "object") {
    if (error) console.warn("loadMyWallet:", error.message);
    return null;
  }
  return {
    balance: Number(data.balance) || 0,
    today: Number(data.today) || 0,
    cap: Number(data.cap) || 10,
    entries: (Array.isArray(data.entries) ? data.entries : []).map((e) => ({ id: e.id, amount: Number(e.amount) || 0, reason: e.reason, title: collectionName(e.title) || "", at: new Date(e.at) })),
  };
}
