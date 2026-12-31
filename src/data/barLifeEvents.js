// BarLife : mes événements BibaCal en cours ou finis depuis moins de 7 jours, où j'ai répondu « On Fire ! » (fonction `get_my_bar_events`, script bibamus-sql-barlife-1-evenements.sql).
// Tant que le script n'est pas lancé, sans réseau ou sans compte : une liste vide, le jeu continue sans événement.
import { supabase } from "../supabaseClient.js";

export async function loadMyBarEvents() {
  const { data, error } = await supabase.rpc("get_my_bar_events");
  if (error) {
    console.warn("loadMyBarEvents:", error.message);
    return [];
  }
  return (data || []).map((r) => ({
    id: r.event_id,
    isPublic: r.kind === "public",
    title: r.title,
    day: r.bar_day,
    from: Date.parse(r.bar_from),
    to: Date.parse(r.bar_to),
    endsAt: Date.parse(r.ends_at),
    hasVenue: r.has_venue === true,
    checked: r.checked === true,
  }));
}
