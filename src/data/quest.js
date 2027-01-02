// Le jeu de la carte (BibaPlay, clé `quest` ; règles dans docs/BIBAPLAY.md ; scripts bibamus-sql-jeux-16-quest.sql et -17-). Version solo : chacun allume ses communes.
// Tout est compté par le serveur. Les contours (public/data/communes-be.json) sont lus à l'ouverture du jeu ; le serveur lit le même fichier pour savoir dans quelle commune est un lieu.
import { supabase } from "../supabaseClient.js";

// Mention exigée par la licence CC BY 4.0 des contours : à garder sous la carte.
export const MAP_CREDIT = "Contours des communes : © IGN/NGI 2025, CC BY 4.0";
export const KNOWN = 5; // points pour « Connue »
export const MASTERED = 12; // points pour « Maîtrisée » (même nombre dans le script 16)
export const levelOf = (points) => (points >= MASTERED ? 3 : points >= KNOWN ? 2 : points > 0 ? 1 : 0);

let shapes = null;
export const shapesNow = () => shapes || undefined; // déjà lus depuis l'ouverture de l'app
// { list: [{ id, name, x, y }], geo } ou null. `x`, `y` : là où le nom tient le mieux.
export async function loadShapes() {
  if (shapes) return shapes;
  try {
    const res = await fetch("/data/communes-be.json");
    if (!res.ok) return null;
    const geo = await res.json();
    if (!Array.isArray(geo.features)) return null;
    shapes = { geo, list: geo.features.map((f) => f.properties) };
    return shapes;
  } catch {
    return null;
  }
}
// { amounts, won: { commune: { light, master, first } }, zones: { commune: [lieux, lieux que j'ai checkés, mes points] } } ou null.
export async function loadMyQuest() {
  try {
    const { data, error } = await supabase.rpc("get_my_quest");
    if (error || !data || !data.zones) {
      if (error) console.warn("loadMyQuest:", error.message);
      return null;
    }
    return data;
  } catch {
    return null;
  }
}
// Une commune de près : { city: le nom de la commune dans BibAtlas, venues: au plus 5 lieux que je n'ai pas checkés, renouvelés chaque jour [{ id, name, village }] } ou null.
export async function loadQuestZone(id) {
  try {
    const { data, error } = await supabase.rpc("get_quest_ideas", { p_zone: id });
    return error || !data || !Array.isArray(data.venues) ? null : data;
  } catch {
    return null;
  }
}
const gap = (a, b) => Math.hypot((a.x - b.x) * 0.636, a.y - b.y); // 0,636 : un degré de longitude est plus court qu'un degré de latitude en Belgique
// Trois idées près de ma meilleure commune : la plus proche de « Maîtrisée », la commune éteinte la plus proche qui a des lieux, la plus proche qui n'en a aucun.
export function ideasFor(list, zones, home) {
  if (!home) return [];
  const near = list.filter((z) => z.id !== home.id).sort((a, b) => gap(a, home) - gap(b, home));
  const of = (z) => zones[z.id] || [0, 0, 0];
  const almost = [home, ...near].filter((z) => of(z)[2] > 0 && of(z)[2] < MASTERED).sort((a, b) => of(b)[2] - of(a)[2])[0];
  const dark = near.find((z) => of(z)[0] > 0 && of(z)[2] === 0);
  const empty = near.find((z) => of(z)[0] === 0);
  return [almost && { kind: "master", zone: almost, left: MASTERED - of(almost)[2] }, dark && { kind: "light", zone: dark, left: of(dark)[0] }, empty && { kind: "first", zone: empty }].filter(Boolean);
}
// Ma commune de départ : celle où j'ai le plus de points, sinon celle de mon profil, sinon celle qui a le plus de lieux.
export function homeOf(list, zones, city) {
  const best = (i) => list.reduce((b, z) => ((zones[z.id] || [0, 0, 0])[i] > (b ? zones[b.id][i] : 0) ? z : b), null);
  const plain = (s) => (s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  return best(2) || list.find((z) => plain(z.name) === plain(city)) || best(0);
}
