import { supabase } from "../supabaseClient.js";
import { loadVenuesByIds, loadEventListsOnce } from "./sharedDirectories.js";
import { EVENT_CATEGORIES } from "../constants.js";
import { EVENT_CATEGORY_LIST_KEY } from "../eventLists.js";
import { orderedList } from "../venueLists.js";

/* ---------------- BIBACAL : LES ÉVÉNEMENTS PRÈS DE SOI ----------------
   Table `events_directory` et fonction `get_nearby_events` (voir docs/DATABASE.md, « BibaCal ») : un événement est toujours lié à une fiche de lieu
   de BibAtlas (concert, soirée DJ, souper… de bar au départ), son emplacement est celui du lieu. L'app ne fait que LIRE : les événements s'encodent dans la
   plateforme de gestion. La fonction ne rend que les événements publiés dont le lieu est visible, du plus proche dans le temps au plus lointain ;
   un événement reste affiché jusqu'à son heure de fin (6 heures après son début s'il n'en a pas). */

// Les catégories d'un événement : la liste de départ du code, complétée par la plateforme de gestion (ajoutées, renommées, supprimées, ordre des puces).
// Rend [{ code, fr }]. Si la lecture échoue, la liste de départ reste utilisable.
export async function loadEventCategories() {
  const lists = await loadEventListsOnce();
  const entry = lists && lists[EVENT_CATEGORY_LIST_KEY];
  return entry ? orderedList(EVENT_CATEGORIES, entry.rows, entry.order) : EVENT_CATEGORIES;
}

// Les noms des catégories d'un événement, dans SON ordre (la première est la principale). Un code qui n'est pas (ou plus) dans la liste est laissé de côté :
// on ne montre jamais un code technique tel quel.
export function eventCategoryNames(event, categoryList) {
  return (event.categories || []).map((code) => (categoryList.find((c) => c.code === code) || {}).fr).filter(Boolean);
}

// L'app est belge pour l'instant : les dates et les heures s'affichent à l'heure de Bruxelles, quel que soit le réglage de l'appareil.
const TIME_ZONE = "Europe/Brussels";
const dayKeyFormat = new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" });
const timeFormat = new Intl.DateTimeFormat("fr-BE", { timeZone: TIME_ZONE, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const dayLongFormat = new Intl.DateTimeFormat("fr-BE", { timeZone: TIME_ZONE, weekday: "long", day: "numeric", month: "long" });

const capitalize = (text) => (text ? text.charAt(0).toUpperCase() + text.slice(1) : text);

export const dayKey = (date) => dayKeyFormat.format(date); // « 2026-12-26 »
export const formatTime = (date) => timeFormat.format(date); // « 21:00 »
export const formatDayLong = (date) => capitalize(dayLongFormat.format(date)); // « Samedi 26 décembre »

// Le jour qui suit une clé « AAAA-MM-JJ » (calcul sur le calendrier, sans heure : pas de souci de changement d'heure).
const nextDayKey = (key) => {
  const [y, m, d] = key.split("-").map(Number);
  const next = new Date(Date.UTC(y, m - 1, d + 1));
  return next.toISOString().slice(0, 10);
};

// Regroupe les événements par jour, dans l'ordre. Un événement déjà commencé (soirée en cours) est rangé sous « Aujourd'hui ».
// Rend [{ key, title, events }].
export function groupEventsByDay(events, now = new Date()) {
  const today = dayKey(now);
  const tomorrow = nextDayKey(today);
  const groups = [];
  const byKey = new Map();
  for (const ev of events) {
    const key = ev.startsAt <= now ? today : dayKey(ev.startsAt);
    let group = byKey.get(key);
    if (!group) {
      const title = key === today ? "Aujourd'hui" : key === tomorrow ? "Demain" : formatDayLong(ev.startsAt);
      group = { key, title, events: [] };
      byKey.set(key, group);
      groups.push(group);
    }
    group.events.push(ev);
  }
  return groups;
}

function rowToEvent(row) {
  return {
    id: row.id,
    venueId: row.venue_id,
    title: row.title,
    description: row.description || "",
    categories: Array.isArray(row.categories) ? row.categories.filter((c) => typeof c === "string" && c !== "") : [],
    startsAt: new Date(row.starts_at),
    endsAt: row.ends_at ? new Date(row.ends_at) : null,
    linkUrl: row.link_url || "",
    distanceMeters: row.distance_meters,
  };
}

// Les événements des `days` prochains jours autour d'un point, avec leur lieu (`venue`, lu par `loadVenuesByIds`). Rend { events, error }.
// Un événement dont le lieu ne se laisse pas relire est écarté (on ne pourrait pas l'ouvrir).
export async function loadNearbyEvents(lat, lng, radiusMeters = 25000, { days = 30, limit = 100 } = {}) {
  const to = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
  const { data, error } = await supabase.rpc("get_nearby_events", { p_lat: lat, p_lng: lng, p_radius_meters: radiusMeters, p_to: to, p_limit: limit });
  if (error) {
    console.error("loadNearbyEvents:", error);
    return { events: [], error: true };
  }
  const rows = (data || []).map(rowToEvent);
  const venues = await loadVenuesByIds(rows.map((e) => e.venueId));
  // `loadVenuesByIds` rend une liste vide à la moindre erreur : des événements sans aucun lieu relu valent une erreur, pas une liste vide.
  if (rows.length > 0 && venues.length === 0) return { events: [], error: true };
  const venueById = new Map(venues.map((v) => [v.id, v]));
  const events = rows.filter((e) => venueById.has(e.venueId)).map((e) => ({ ...e, venue: venueById.get(e.venueId) }));
  return { events, error: false };
}
