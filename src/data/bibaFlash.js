import { supabase } from "../supabaseClient.js";

/* ---------------- BIBAFLASH : ANECDOTES ET INFOS EN BREF ----------------
   Table `flash_infos` (voir docs/DATABASE.md, « BibaFlash ») : une anecdote sur un produit, une marque ou un producteur, écrite dans la plateforme de gestion. Elle a une à trois catégories (`categories` :
   Orval est un produit ET une marque), une fiche liée facultative par catégorie (`product_id`, `brand_id`, `producer_id`) et un lien facultatif en https (`link_url`) vers sa page sur le web (SQL 5).
   L'app la lit par la fonction `flash_feed` (SQL 10), jamais dans la table : seules les anecdotes « published » dont l'heure de publication est passée (`publish_at <= now()`) et, pour une anecdote réservée à une région
   (`place_name`, `place_lat`, `place_lng`, `radius_km`, SQL 8), seulement si la commune de la personne est dans son rayon. Une personne dont la position est inconnue les voit toutes. Le même tri sert la pastille « nouveau »
   (`flash_new_count`) et le Push (`run_flash_sends`), pour que les trois disent la même chose.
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

// Les anecdotes lues à chaque fois (les plus récentes d'abord) : 20 à l'ouverture de l'écran, puis 20 de plus à chaque « Voir plus » (décidé par Mehdi le 2026-12-23).
// Ce chiffre n'a rien de technique : assez pour remplir l'écran sans alourdir l'ouverture.
export const FLASH_PAGE_SIZE = 20;

// La colonne de la fiche liée de chaque catégorie.
const ENTITY_ID_COLUMN = { product: "product_id", brand: "brand_id", producer: "producer_id" };

// Un lien n'est gardé que s'il est en https (un « javascript: » ou un lien en http est écarté).
function httpsUrl(value) {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value.trim());
    return url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}

// La fiche liée d'une catégorie : sa table et la colonne de sa petite image.
const ENTITY_SOURCE = {
  product: { table: "drinks_directory", photo: "photo_url" },
  brand: { table: "brands_directory", photo: "logo_url" },
  producer: { table: "breweries_directory", photo: "profile_photo_url" },
};

// Une page d'anecdotes publiées pour cette personne (sa région comprise), à partir de la `offset`-ième (0 = les plus récentes), dans la catégorie `category` si elle est donnée (le filtre se fait côté serveur : « Marques » donne des
// marques même si elles sont plus anciennes que la page) : { items, hasMore } (`hasMore` : il en reste après cette page) ou { error }.
// Chaque anecdote : { id, categories (dans l'ordre Produit, Marque, Producteur), title, body, imageUrl, linkUrl (https ou null), publishAt, entities } où `entities` = les fiches liées trouvées,
// dans l'ordre des catégories : [{ category, id, name, photoUrl }] (une fiche supprimée est simplement absente).
// Un échec de lecture des fiches liées n'empêche pas d'afficher les anecdotes (elles s'affichent alors sans leurs fiches).
export async function loadFlashFeed({ category = null, offset = 0 } = {}) {
  // Une anecdote de plus que la page : sa seule présence dit qu'il y a une suite (elle n'est pas gardée). Le tri (récent d'abord, puis l'identifiant) et la région sont faits par la fonction.
  const { data, error } = await supabase.rpc("flash_feed", {
    p_category: category && FLASH_CATEGORY_KEYS.includes(category) ? category : null,
    p_offset: offset,
    p_limit: FLASH_PAGE_SIZE + 1,
  });
  if (error) {
    console.error("loadFlashFeed:", error);
    return { error: error.message };
  }
  const rows = data || [];
  const hasMore = rows.length > FLASH_PAGE_SIZE;
  const items = rows.slice(0, FLASH_PAGE_SIZE).map((i) => {
    const categories = orderFlashCategories(i.categories);
    return {
      id: i.id,
      categories,
      entityIds: Object.fromEntries(categories.map((c) => [c, i[ENTITY_ID_COLUMN[c]] || null])),
      title: i.title,
      body: i.body,
      imageUrl: i.image_url || null,
      linkUrl: httpsUrl(i.link_url),
      publishAt: i.publish_at,
      entities: [],
    };
  });
  const found = {};
  await Promise.all(
    Object.entries(ENTITY_SOURCE).map(async ([category, source]) => {
      const ids = [...new Set(items.map((i) => i.entityIds[category]).filter(Boolean))];
      if (ids.length === 0) return;
      const { data: rows, error: entitiesError } = await supabase.from(source.table).select(`id, name, ${source.photo}`).in("id", ids);
      if (entitiesError) {
        console.error("loadFlashFeed (fiches liées):", entitiesError);
        return;
      }
      found[category] = Object.fromEntries((rows || []).map((r) => [r.id, { category, id: r.id, name: r.name, photoUrl: r[source.photo] || null }]));
    })
  );
  items.forEach((i) => {
    i.entities = i.categories.map((c) => (found[c] && i.entityIds[c] ? found[c][i.entityIds[c]] : null)).filter(Boolean);
  });
  return { items, hasMore };
}

// Le nombre de nouvelles anecdotes de l'accueil (la pastille de la tuile) : publiées depuis la dernière ouverture de l'écran, avec au moins une des catégories choisies, et dans la région de la personne. 0 si aucune catégorie
// ou en cas d'échec (une pastille qui manque vaut mieux qu'une erreur sur l'accueil).
export async function loadFlashNewCount(seenAt, categories) {
  const chosen = (categories || []).filter((c) => FLASH_CATEGORY_KEYS.includes(c));
  if (chosen.length === 0 || !seenAt) return 0;
  const { data, error } = await supabase.rpc("flash_new_count", { p_since: seenAt, p_categories: chosen });
  if (error) {
    console.error("loadFlashNewCount:", error);
    return 0;
  }
  return Number(data) || 0;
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

// Une anecdote est « nouvelle » quand elle est publiée après la dernière ouverture de l'écran et qu'une de ses catégories est choisie.
export function isFlashNew(item, seenAt, categories) {
  return !!seenAt && item.categories.some((c) => (categories || []).includes(c)) && new Date(item.publishAt).getTime() > new Date(seenAt).getTime();
}

const flashDayFormat = new Intl.DateTimeFormat("fr-BE", { timeZone: "Europe/Brussels", day: "numeric", month: "long" });
const flashDayYearFormat = new Intl.DateTimeFormat("fr-BE", { timeZone: "Europe/Brussels", day: "numeric", month: "long", year: "numeric" });
const flashYearOf = (date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Brussels", year: "numeric" }).format(date);

// « 23 décembre » (avec l'année quand ce n'est pas l'année en cours), en heure de Belgique.
export function formatFlashDate(iso, now = new Date()) {
  const date = new Date(iso);
  return flashYearOf(date) === flashYearOf(now) ? flashDayFormat.format(date) : flashDayYearFormat.format(date);
}
