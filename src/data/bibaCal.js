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
const dayShortFormat = new Intl.DateTimeFormat("fr-BE", { timeZone: TIME_ZONE, day: "numeric", month: "short" });

const capitalize = (text) => (text ? text.charAt(0).toUpperCase() + text.slice(1) : text);

export const dayKey = (date) => dayKeyFormat.format(date); // « 2026-12-26 »
export const formatTime = (date) => timeFormat.format(date); // « 21:00 »
export const formatDayLong = (date) => capitalize(dayLongFormat.format(date)); // « Samedi 26 décembre »
export const formatDayShort = (date) => dayShortFormat.format(date); // « 16 févr. »

// Les heures d'un événement (colonne « time_mode », voir docs/DATABASE.md) : « hours » = début et fin saisis ; les autres valeurs (day_evening aujourd'hui ; day et evening
// pour d'anciens événements) = pas d'heure de fin : la plateforme de gestion garde le début tapé et fixe la fin au lendemain du dernier jour (minuit pour « day », 6 h sinon).
export const TIME_MODE_LABELS = { day: "Toute la journée", evening: "Toute la soirée", day_evening: "Journée + soirée" };
export const hasHours = (event) => event.timeMode === "hours";
// Une heure de fin saisie : la ligne d'heure est « De 21:00 à 23:30 » ; sinon « À partir de 21:00 » (un événement « hours » sans fin compte aussi comme « sans heure de fin »).
export const hasEndHour = (event) => hasHours(event) && !!event.endsAt;

// Le dernier jour d'un événement sans heure de fin. La fin tombe le lendemain à minuit ou à 6 h : 12 heures plus tôt, on est bien le dernier jour,
// changement d'heure compris (7 heures se trompaient le 30 octobre 2027).
export const lastDayOf = (event) => (hasHours(event) || !event.endsAt ? null : new Date(event.endsAt.getTime() - 12 * 60 * 60 * 1000));
export const isMultiDay = (event) => {
  const last = lastDayOf(event);
  return !!last && dayKey(last) !== dayKey(event.startsAt);
};

// L'heure de départ d'un événement sans heure de fin, au format « À partir de 21:00 » (décidé par Mehdi le 2026-12-22 : l'heure est tapée à l'encodage, écrite « 00:00 » partout).
export const fromTimeText = (event) => `À partir de ${formatTime(event.startsAt)}`;

// Ce qui remplace l'heure dans la liste : « À partir de 21:00 », ou « À partir de 00:00, jusqu'au 16 févr. » sur plusieurs jours.
export const timeModeText = (event) => fromTimeText(event) + (isMultiDay(event) ? `, jusqu'au ${formatDayShort(lastDayOf(event))}` : "");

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

// Un événement sans lieu de BibAtlas (« autre endroit » : la Ville de Malmedy pour le Carnaval, un marché de Noël…) porte lui-même son nom (facultatif), sa commune et,
// s'il y en a une, son adresse ; l'app lui fabrique un faux lieu (`isPlace`, sans identifiant) pour que les listes et la fiche le montrent comme les autres.
// Sans nom, le nom du lieu reste vide et seule la commune s'affiche.
function placeToVenue(row) {
  return {
    id: null,
    isPlace: true,
    name: row.place_name || "",
    streetName: row.place_street || "",
    streetNumber: row.place_street_number || "",
    postalCode: row.place_postal_code || "",
    city: row.place_city || "",
    village: null,
    country: "Belgique",
    profilePhotoUrl: null,
    avatarEmoji: null,
  };
}

function rowToEvent(row) {
  return {
    id: row.id,
    venueId: row.venue_id || null,
    place: row.venue_id ? null : placeToVenue(row),
    title: row.title,
    description: row.description || "",
    categories: Array.isArray(row.categories) ? row.categories.filter((c) => typeof c === "string" && c !== "") : [],
    startsAt: new Date(row.starts_at),
    endsAt: row.ends_at ? new Date(row.ends_at) : null,
    timeMode: TIME_MODE_LABELS[row.time_mode] ? row.time_mode : "hours",
    linkUrl: row.link_url || "",
    imageUrl: row.image_url || null,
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
  const venueIds = rows.filter((e) => e.venueId).map((e) => e.venueId);
  const venues = venueIds.length > 0 ? await loadVenuesByIds(venueIds) : [];
  // `loadVenuesByIds` rend une liste vide à la moindre erreur : des événements de lieux sans aucun lieu relu valent une erreur, pas une liste vide.
  if (venueIds.length > 0 && venues.length === 0) return { events: [], error: true };
  const venueById = new Map(venues.map((v) => [v.id, v]));
  // Un événement de lieu dont le lieu ne se laisse pas relire est écarté ; un « autre endroit » n'a pas besoin de lieu.
  const events = rows.filter((e) => e.place || venueById.has(e.venueId)).map((e) => ({ ...e, venue: e.place || venueById.get(e.venueId) }));
  return { events, error: false };
}
