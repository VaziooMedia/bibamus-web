import { supabase } from "../supabaseClient.js";

/* ---------------- BIBAFLASH : ANECDOTES ET INFOS EN BREF ----------------
   Table `flash_infos` (voir docs/DATABASE.md, « BibaFlash ») : une anecdote sur un produit, une marque ou un producteur, écrite dans la plateforme de gestion.
   L'app la lit directement : la règle d'accès ne laisse passer que les anecdotes « published » dont l'heure de publication est passée (`publish_at <= now()`).
   Réglages de la personne (colonnes de `profiles`, SQL 3) : `flash_push` (le Push de BibaFlash), `flash_categories` (les catégories qui l'intéressent, pour le Push ET pour la pastille « nouveau »)
   et `flash_seen_at` (la dernière ouverture de l'écran : ce qui est publié après est « nouveau »). Ils ne s'écrivent que par `set_flash_settings` et `mark_flash_seen`,
   jamais par la sauvegarde générale du profil. */

export const FLASH_CATEGORIES = [
  { key: "product", label: "Produit", plural: "Produits" },
  { key: "brand", label: "Marque", plural: "Marques" },
  { key: "producer", label: "Producteur", plural: "Producteurs" },
];
export const FLASH_CATEGORY_KEYS = FLASH_CATEGORIES.map((c) => c.key);
export const FLASH_CATEGORY_LABEL = Object.fromEntries(FLASH_CATEGORIES.map((c) => [c.key, c.label]));

// Les anecdotes lues d'un coup (les plus récentes d'abord). Mehdi les écrit à la main : cent couvrent longtemps ; au-delà, un « Voir plus » sera à prévoir.
const FLASH_FEED_LIMIT = 100;

// La fiche liée d'une catégorie : sa table et la colonne de sa petite image.
const ENTITY_SOURCE = {
  product: { table: "drinks_directory", photo: "photo_url" },
  brand: { table: "brands_directory", photo: "logo_url" },
  producer: { table: "breweries_directory", photo: "profile_photo_url" },
};

// Les anecdotes publiées, chacune avec sa fiche liée (`entity` : { id, name, photoUrl } ou null : pas de lien, ou fiche introuvable) : { items } ou { error }.
// Un échec de lecture des fiches liées n'empêche pas d'afficher les anecdotes (elles s'affichent alors sans leur fiche).
export async function loadFlashFeed() {
  const { data, error } = await supabase.from("flash_infos").select("id, category, entity_id, title, body, image_url, publish_at").order("publish_at", { ascending: false }).limit(FLASH_FEED_LIMIT);
  if (error) {
    console.error("loadFlashFeed:", error);
    return { error: error.message };
  }
  const items = (data || []).map((i) => ({ id: i.id, category: i.category, entityId: i.entity_id || null, title: i.title, body: i.body, imageUrl: i.image_url || null, publishAt: i.publish_at, entity: null }));
  await Promise.all(
    Object.entries(ENTITY_SOURCE).map(async ([category, source]) => {
      const ids = [...new Set(items.filter((i) => i.category === category && i.entityId).map((i) => i.entityId))];
      if (ids.length === 0) return;
      const { data: rows, error: entitiesError } = await supabase.from(source.table).select(`id, name, ${source.photo}`).in("id", ids);
      if (entitiesError) {
        console.error("loadFlashFeed (fiches liées):", entitiesError);
        return;
      }
      const byId = Object.fromEntries((rows || []).map((r) => [r.id, { id: r.id, name: r.name, photoUrl: r[source.photo] || null }]));
      items.forEach((i) => {
        if (i.category === category && i.entityId) i.entity = byId[i.entityId] || null;
      });
    })
  );
  return { items };
}

// Le nombre de nouvelles anecdotes de l'accueil (la pastille de la tuile) : publiées depuis la dernière ouverture de l'écran, dans les catégories choisies. 0 si aucune catégorie
// ou en cas d'échec (une pastille qui manque vaut mieux qu'une erreur sur l'accueil).
export async function loadFlashNewCount(seenAt, categories) {
  const chosen = (categories || []).filter((c) => FLASH_CATEGORY_KEYS.includes(c));
  if (chosen.length === 0 || !seenAt) return 0;
  const { count, error } = await supabase.from("flash_infos").select("id", { count: "exact", head: true }).gt("publish_at", seenAt).in("category", chosen);
  if (error) {
    console.error("loadFlashNewCount:", error);
    return 0;
  }
  return count || 0;
}

// L'écran a été ouvert : tout ce qui est publié jusqu'ici n'est plus « nouveau ». { ok } ou { error }.
export async function markFlashSeen() {
  const { error } = await supabase.rpc("mark_flash_seen");
  if (error) {
    console.error("markFlashSeen:", error);
    return { error: "failed" };
  }
  return { ok: true };
}

// Enregistre le Push (oui / non) et les catégories choisies. { ok } ou { error }.
export async function setFlashSettings(push, categories) {
  const { error } = await supabase.rpc("set_flash_settings", { p_push: !!push, p_categories: categories });
  if (error) {
    console.error("setFlashSettings:", error);
    return { error: "failed" };
  }
  return { ok: true };
}

// Les catégories choisies dans l'ordre fixe produit, marque, producteur (comme la base les range).
export const orderFlashCategories = (categories) => FLASH_CATEGORY_KEYS.filter((k) => (categories || []).includes(k));

// Une anecdote est « nouvelle » quand elle est publiée après la dernière ouverture de l'écran et dans une catégorie choisie.
export function isFlashNew(item, seenAt, categories) {
  return !!seenAt && (categories || []).includes(item.category) && new Date(item.publishAt).getTime() > new Date(seenAt).getTime();
}

const flashDayFormat = new Intl.DateTimeFormat("fr-BE", { timeZone: "Europe/Brussels", day: "numeric", month: "long" });
const flashDayYearFormat = new Intl.DateTimeFormat("fr-BE", { timeZone: "Europe/Brussels", day: "numeric", month: "long", year: "numeric" });
const flashYearOf = (date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Brussels", year: "numeric" }).format(date);

// « 23 décembre » (avec l'année quand ce n'est pas l'année en cours), en heure de Belgique.
export function formatFlashDate(iso, now = new Date()) {
  const date = new Date(iso);
  return flashYearOf(date) === flashYearOf(now) ? flashDayFormat.format(date) : flashDayYearFormat.format(date);
}
