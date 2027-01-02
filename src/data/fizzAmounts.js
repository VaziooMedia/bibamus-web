// Les montants des Fizz : table `fizz_settings` (script bibamus-sql-fizz-5-montants.sql), réglée depuis la Gestion (Fonctionnalités → BibaPlay → FizzWallet).
// L'app ne fait que les AFFICHER : c'est le serveur qui paie et qui retire. Tant que la lecture n'a pas répondu, ou si elle échoue : le dernier état connu de cet appareil, sinon les montants d'origine.
import { useEffect, useState } from "react";
import { supabase } from "../supabaseClient.js";

export const FIZZ_DEFAULTS = {
  drink_check: 10, drink_rating: 10, venue_check: 20, venue_rating: 10, drink_recheck: 2, venue_recheck: 4, recheck_cap: 10, daily_cap: 50,
  new_drink: 100, new_venue: 100, new_shop: 75, report: 25, collection: 100,
  predict_result: 10, predict_exact: 30, predict_gap: 20, predict_duel: 20, predict_week: 150, quest_light: 20, quest_master: 50, quest_first: 50, quest_week: 150, // Predict, gagnés sans rien miser ; `predict_week` : le maximum par semaine
  open_1: 200, open_2: 500, open_3: 1000, open_4: 2000, loan_rate: 30, dividend: 50, // BarLife, portefeuille privé
  price_terrace: 2500, price_kitchen: 8000, lake_caps: 10000, lake_fizz: 200, // BarLife, payé par la société (sauf lake_fizz)
};
const CACHE_KEY = "bibamus.fizzAmounts.v2";
const FRESH_MS = 60 * 1000;
let memory = null;
let memoryAt = 0;
const listeners = new Set();

const normalize = (raw) => Object.fromEntries(Object.entries(FIZZ_DEFAULTS).map(([k, n]) => [k, raw && Number.isInteger(raw[k]) && raw[k] >= 0 ? raw[k] : n]));
function cached() {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? normalize(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}
export const getFizzAmountsNow = () => memory || cached() || FIZZ_DEFAULTS;

// Relit la table et prévient les écrans ouverts. Rend toujours des montants utilisables.
export async function loadFizzAmounts() {
  const { data, error } = await supabase.from("fizz_settings").select("key, amount");
  if (error || !Array.isArray(data) || data.length === 0) {
    if (error) console.warn("loadFizzAmounts:", error.message);
    return getFizzAmountsNow();
  }
  memory = normalize(Object.fromEntries(data.map((r) => [r.key, r.amount])));
  memoryAt = Date.now();
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(memory));
  } catch {
    /* stockage indisponible : sans importance */
  }
  listeners.forEach((fn) => fn(memory));
  return memory;
}

export function useFizzAmounts() {
  const [amounts, setAmounts] = useState(getFizzAmountsNow);
  useEffect(() => {
    listeners.add(setAmounts);
    if (!memory || Date.now() - memoryAt > FRESH_MS) loadFizzAmounts();
    return () => listeners.delete(setAmounts);
  }, []);
  return amounts;
}
