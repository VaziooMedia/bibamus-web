// Les montants des Fizz : table `fizz_settings` (script bibamus-sql-fizz-5-montants.sql), réglée depuis la Gestion (Fonctionnalités → BibaPlay → Portefeuille).
// L'app ne fait que les AFFICHER : c'est le serveur qui paie et qui retire. Tant que la lecture n'a pas répondu, ou si elle échoue : le dernier état connu de cet appareil, sinon les montants d'origine.
import { useEffect, useState } from "react";
import { supabase } from "../supabaseClient.js";

export const FIZZ_DEFAULTS = {
  drink_check: 1, drink_rating: 1, venue_check: 2, venue_rating: 1, daily_cap: 10,
  new_drink: 20, new_venue: 20, new_shop: 15, report: 5, collection: 25,
  price_terrace: 25, price_kitchen: 60, price_rush: 5, lake_caps: 100000, lake_fizz: 20,
};
const CACHE_KEY = "bibamus.fizzAmounts.v1";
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
