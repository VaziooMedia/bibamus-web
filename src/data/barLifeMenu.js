// BarLife, la carte des boissons (fonction `get_my_bar_menu`, script bibamus-sql-barlife-3-carte-collections.sql, règles dans docs/JEU-DU-BAR.md).
// Les produits que j'ai checkés, leurs points, et mes collections. Le serveur paie au passage la collection terminée (`won`, une par jour).
import { supabase } from "../supabaseClient.js";

// { won: nom ou null, balance, items: [{ id, name, family, rated, done, mine, photo }], collections: [{ key, kind, goal, name, have, paid }] }, ou null (script pas lancé, réseau).
// Le rond-profil des fiches (`photo_url`), lu à part : le serveur ne le rend pas avec la carte. Sans photo ou sans réponse, la carte garde ses dessins.
async function withPhotos(items) {
  const photos = {};
  const ids = items.map((i) => i.id);
  const parts = [];
  for (let k = 0; k < ids.length; k += 100) parts.push(ids.slice(k, k + 100));
  await Promise.all(parts.map(async (part) => {
    const { data } = await supabase.from("drinks_directory").select("id, photo_url").in("id", part);
    (Array.isArray(data) ? data : []).forEach((d) => (photos[d.id] = d.photo_url || null));
  })).catch(() => {});
  return items.map((i) => ({ ...i, photo: photos[i.id] || null }));
}
// Le serveur appelle encore une collection « Fiches complètes » : on ne complète jamais une fiche existante (Mehdi, 2027-01-01, 21:36).
export const collectionName = (name) => (name === "Fiches complètes" ? "Boissons à 3 points" : name);
export async function loadMyBarMenu() {
  try {
    const { data, error } = await supabase.rpc("get_my_bar_menu");
    if (error || !data || !Array.isArray(data.items)) {
      if (error) console.warn("loadMyBarMenu:", error.message);
      return null;
    }
    return { won: collectionName(data.won) || null, balance: Number(data.balance) || 0, items: await withPhotos(data.items), collections: Array.isArray(data.collections) ? data.collections.map((c) => ({ ...c, name: collectionName(c.name) })) : [] };
  } catch {
    return null;
  }
}
export const menuPoints = (items) => items.reduce((n, i) => n + 1 + (i.rated ? 1 : 0) + (i.done ? 1 : 0), 0);
