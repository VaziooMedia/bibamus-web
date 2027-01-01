// BarLife, visiter la ville d'un de mes Bibax (script bibamus-sql-barlife-7-visites.sql). Lecture seule ; le serveur ne rend ni son argent, ni les prénoms de son équipe.
import { supabase } from "../supabaseClient.js";
import { loadConversationProfiles } from "./messaging.js";
import { readBar } from "../barLife.js";
import { THEME } from "../barCity.js";

// Mes Bibax qui jouent : [{ id, name, avatarUrl, group, bars }] ; null si la lecture échoue.
export async function loadNeighbors() {
  try {
    const { data, error } = await supabase.rpc("get_bar_neighbors");
    if (error || !Array.isArray(data)) return null;
    const people = await loadConversationProfiles(data.map((n) => n.id));
    return data.map((n) => {
      const p = people[n.id] || {};
      return { id: n.id, name: p.displayName || "Un Bibax", avatarUrl: p.avatarUrl, group: n.group, bars: n.bars };
    });
  } catch {
    return null;
  }
}
// { bar, lake: { name, b } ou null } ; null si la visite n'est pas possible.
export async function loadVisit(userId) {
  try {
    const { data, error } = await supabase.rpc("visit_bar_city", { p_user: userId });
    if (error || !data) return null;
    const bar = readBar(data.state, data.state.from);
    return bar && { bar, lake: data.lake && (!data.lake.b || THEME[data.lake.b.theme]) ? data.lake : null };
  } catch {
    return null;
  }
}
