import { supabase } from "../supabaseClient.js";
import { loadVenuesByIds, loadEventListsOnce, attachUsernames } from "./sharedDirectories.js";
import { EVENT_CATEGORIES } from "../constants.js";
import { EVENT_CATEGORY_LIST_KEY } from "../eventLists.js";
import { orderedList } from "../venueLists.js";

/* ---------------- BIBACAL : LES ÉVÉNEMENTS PRÈS DE SOI ----------------
   Table `events_directory` et fonction `get_nearby_events` (voir docs/DATABASE.md, « BibaCal ») : un événement est toujours lié à une fiche de lieu
   de BibAtlas (concert, soirée DJ, souper… de bar au départ), son emplacement est celui du lieu. L'app ne fait que LIRE les événements (ils s'encodent dans la
   plateforme de gestion) ; seule la participation s'y écrit (voir plus bas). La fonction ne rend que les événements publiés dont le lieu est visible, du plus proche dans le temps au plus lointain ;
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
const dayMediumFormat = new Intl.DateTimeFormat("fr-BE", { timeZone: TIME_ZONE, weekday: "short", day: "numeric", month: "short" });
export const formatDayMedium = (date) => capitalize(dayMediumFormat.format(date)); // « Sam. 26 déc. »

// Les heures d'un événement (colonne « time_mode », voir docs/DATABASE.md) : « hours » = début et fin saisis ; les autres valeurs (day_evening aujourd'hui ; day et evening
// pour d'anciens événements) = pas d'heure de fin : la plateforme de gestion garde le début tapé et fixe la fin au lendemain du dernier jour (minuit pour « day », 6 h sinon).
export const TIME_MODE_LABELS = { day: "Toute la journée", evening: "Toute la soirée", day_evening: "Journée + soirée" };
export const hasHours = (event) => event.timeMode === "hours";
// Une heure de fin saisie : la ligne d'heure est « De 21:00 à 23:30 » ; sinon « À partir de 21:00 » (un événement « hours » sans fin compte aussi comme « sans heure de fin »).
export const hasEndHour = (event) => hasHours(event) && !!event.endsAt;
// Sans heure (décidé par Mehdi le 2026-12-23 : l'heure est obligatoire par défaut, mais celui qui encode peut choisir « Sans heure » dans la gestion) : « day », de minuit du premier jour à minuit après le dernier.
// La liste dit « Toute la journée » ; la fiche n'affiche que la date.
export const hasNoHours = (event) => event.timeMode === "day";

// Le dernier jour d'un événement sans heure de fin. La fin tombe le lendemain à minuit ou à 6 h : 12 heures plus tôt, on est bien le dernier jour,
// changement d'heure compris (7 heures se trompaient le 30 octobre 2027).
export const lastDayOf = (event) => (hasHours(event) || !event.endsAt ? null : new Date(event.endsAt.getTime() - 12 * 60 * 60 * 1000));
export const isMultiDay = (event) => {
  const last = lastDayOf(event);
  return !!last && dayKey(last) !== dayKey(event.startsAt);
};

// Un événement avec heures qui finit un autre jour que son début, pour que la fiche d'un événement privé écrive les deux dates (décidé par Mehdi le 2026-12-25 : « commence le 01/01 à 20 h, termine le 02/01 à 3 h »).
// Une soirée qui finit le lendemain matin jusqu'à 6 h reste « une seule soirée » (comme les événements « soir » de la gestion, 18 h → 6 h) : la fiche garde alors le jour du début et « De 20:00 à 03:00 ».
export const endsOnAnotherDay = (event) => {
  if (!hasEndHour(event)) return false;
  const startKey = dayKey(event.startsAt);
  const endKey = dayKey(event.endsAt);
  if (endKey === startKey) return false;
  const next = new Date(`${startKey}T00:00:00Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  return !(endKey === next.toISOString().slice(0, 10) && formatTime(event.endsAt) <= "06:00");
};

// Le compte à rebours de la fiche (demandé par Mehdi le 2027-01-01) : semaines, jours, heures, minutes, secondes (clés `sem`, `j`, `h`, `min`, `s` ; les mots « Sem. », « Jours », « Heures », « Min. », « Sec. » sont écrits par la fiche).
// Les unités vides en tête disparaissent (un événement dans 3 jours ne montre pas de semaines ; dans 12 minutes, ni jours ni heures), les suivantes restent (2 sem., 0 jours, 5 heures).
export const countdownParts = (ms) => {
  const total = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(total / 86400);
  const weeks = Math.floor(days / 7);
  const hours = Math.floor((total % 86400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const parts = [];
  if (weeks) parts.push({ value: weeks, unit: "sem" });
  if (weeks || days) parts.push({ value: days % 7, unit: "j" });
  if (weeks || days || hours) parts.push({ value: hours, unit: "h" });
  if (weeks || days || hours || minutes) parts.push({ value: minutes, unit: "min" });
  parts.push({ value: total % 60, unit: "s" });
  return parts;
};

// L'heure de départ d'un événement sans heure de fin, au format « À partir de 21:00 » (décidé par Mehdi le 2026-12-22 : l'heure est tapée à l'encodage, écrite « 00:00 » partout).
export const fromTimeText = (event) => `À partir de ${formatTime(event.startsAt)}`;

// Ce qui remplace l'heure dans la liste : « À partir de 21:00 » (« Toute la journée » sans heure), suivi de « , jusqu'au 16 févr. » sur plusieurs jours.
export const timeModeText = (event) => (hasNoHours(event) ? TIME_MODE_LABELS.day : fromTimeText(event)) + (isMultiDay(event) ? `, jusqu'au ${formatDayShort(lastDayOf(event))}` : "");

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

// Le filtre de période de la vue Carte (décidé par Mehdi le 2026-12-24) : « Aujourd'hui », « Ce weekend » (vendredi, samedi, dimanche) et « 7 prochains jours » ; « all » (aucune puce choisie, au départ) montre tout.
// Il ne change que la carte ; la liste montre toujours tout. `none` : la phrase posée sur la carte quand la période n'a aucun événement.
export const CAL_PERIODS = [
  { key: "all", label: "Tout", none: "" },
  { key: "today", label: "Aujourd'hui", none: "Aucun event aujourd'hui." },
  { key: "weekend", label: "Ce weekend", none: "Aucun event ce weekend." },
  { key: "week", label: "7 prochains jours", none: "Aucun event dans les 7 prochains jours." },
];
export const CAL_PERIOD_DEFAULT = "all";
export const normalizeCalPeriod = (value) => (CAL_PERIODS.some((p) => p.key === value) ? value : CAL_PERIOD_DEFAULT);

// Une clé « AAAA-MM-JJ » décalée de n jours, et le jour de la semaine d'une clé (0 = dimanche … 6 = samedi) : calculs sur le calendrier, sans heure.
const addDaysToKey = (key, n) => {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
};
const weekdayOfKey = (key) => {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
};

// Les jours d'une période : { from, to } (clés incluses), ou null pour « Tout ».
// « Ce weekend » : le vendredi, le samedi et le dimanche qui viennent ; du vendredi au dimanche, la période commence aujourd'hui (le passé ne compte plus).
// « 7 prochains jours » : aujourd'hui et les six jours qui suivent.
export function periodDays(period, now = new Date()) {
  const today = dayKey(now);
  if (period === "today") return { from: today, to: today };
  if (period === "week") return { from: today, to: addDaysToKey(today, 6) };
  if (period === "weekend") {
    const weekday = weekdayOfKey(today);
    if (weekday === 5) return { from: today, to: addDaysToKey(today, 2) };
    if (weekday === 6) return { from: today, to: addDaysToKey(today, 1) };
    if (weekday === 0) return { from: today, to: today };
    const friday = addDaysToKey(today, 5 - weekday);
    return { from: friday, to: addDaysToKey(friday, 2) };
  }
  return null;
}

// Les jours où un événement a lieu : du jour où il commence (aujourd'hui s'il est déjà commencé : « En cours » compte pour aujourd'hui, comme dans la liste)
// au dernier jour pour un événement sans heure de fin (un Carnaval sur plusieurs jours) ; une soirée qui finit après minuit reste sur son jour de départ.
export function eventDays(event, now = new Date()) {
  const today = dayKey(now);
  const from = event.startsAt <= now ? today : dayKey(event.startsAt);
  const last = lastDayOf(event);
  const to = last ? dayKey(last) : from;
  return { from, to: to < from ? from : to };
}

// Vrai si l'événement a lieu au moins un jour de la période.
export function eventInPeriod(event, period, now = new Date()) {
  const days = periodDays(period, now);
  if (!days) return true;
  const e = eventDays(event, now);
  return e.from <= days.to && e.to >= days.from;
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
    // L'organisateur (SQL 17) : texte libre ; vide = l'organisateur est le lieu (rien à afficher de plus). Avant le script, la colonne manque : vide aussi.
    organizer: typeof row.organizer === "string" ? row.organizer.trim() : "",
    distanceMeters: row.distance_meters,
    // La position de l'événement (SQL 19 : le lieu de BibAtlas, ou l'autre endroit) pour la vue carte ; vides tant que le script n'est pas lancé.
    lat: typeof row.lat === "number" ? row.lat : null,
    lng: typeof row.lng === "number" ? row.lng : null,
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

// Les événements d'une liste regroupés par endroit pour la carte : une épingle par position (décidé par Mehdi le 2026-12-24 : une épingle par lieu). Un lieu de BibAtlas et un « autre endroit »
// à la même position ne feraient qu'une seule épingle (deux épingles l'une sur l'autre, dont une intouchable) : ils sont regroupés.
// Chaque groupe : { key, lat, lng, name, venue, events } avec les événements dans l'ordre reçu (par début) ; `name` et `venue` sont ceux du premier événement.
// Un événement sans position n'a pas d'épingle (il reste dans la liste).
export const placeNameOf = (event) => (event.venue && (event.venue.name || event.venue.city)) || "";
export function groupEventsByPlace(events) {
  const groups = new Map();
  for (const e of events) {
    if (e.lat == null || e.lng == null) continue;
    const key = `${e.lat.toFixed(5)},${e.lng.toFixed(5)}`;
    if (!groups.has(key)) groups.set(key, { key, lat: e.lat, lng: e.lng, name: placeNameOf(e), venue: e.venue, events: [] });
    groups.get(key).events.push(e);
  }
  return [...groups.values()];
}

// Les colonnes lues directement dans la table (l'organisateur, SQL 17, s'y ajoute tant que la colonne existe : voir les deux fonctions suivantes).
const VENUE_EVENT_COLUMNS = "id, venue_id, title, description, categories, starts_at, ends_at, time_mode, link_url, image_url";
const BY_ID_EVENT_COLUMNS = `${VENUE_EVENT_COLUMNS}, place_name, place_street, place_street_number, place_postal_code, place_city`;

// Les prochains événements d'UN lieu (bloc « Prochains événements » de sa fiche), du plus proche au plus lointain. Rend { events, error }.
// Lecture directe de la table (les comptes connectés lisent les événements publiés), sans nouvelle fonction SQL : même règle que `get_nearby_events`, un événement reste là
// jusqu'à son heure de fin (6 heures après son début s'il n'en a pas). Chaque événement reçoit `venue` (le lieu de la fiche) : il s'ouvre comme dans la liste de BibaCal.
export async function loadVenueUpcomingEvents(venue, { limit = 20 } = {}) {
  if (!venue || !venue.id) return { events: [], error: false };
  const nowIso = new Date().toISOString();
  const sinceIso = new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString();
  const read = (columns) =>
    supabase
      .from("events_directory")
      .select(columns)
      .eq("venue_id", venue.id)
      .eq("status", "published")
      .or(`ends_at.gte.${nowIso},and(ends_at.is.null,starts_at.gte.${sinceIso})`)
      .order("starts_at", { ascending: true })
      .limit(limit);
  // Avec l'organisateur (SQL 17) ; avant le script la colonne n'existe pas et la lecture échoue : on relit sans elle.
  let { data, error } = await read(`${VENUE_EVENT_COLUMNS}, organizer`);
  if (error) ({ data, error } = await read(VENUE_EVENT_COLUMNS));
  if (error) {
    console.error("loadVenueUpcomingEvents:", error);
    return { events: [], error: true };
  }
  return { events: (data || []).map((row) => ({ ...rowToEvent(row), venue })), error: false };
}

// Un événement par son identifiant (ouverture de sa fiche depuis une notification de rappel), avec son lieu. Rend l'événement, ou null s'il n'existe plus, est masqué ou si la lecture échoue.
// Lecture directe de la table (les comptes connectés lisent les événements publiés), comme `loadVenueUpcomingEvents` ; pas de distance (on ne connaît pas le point de départ de la liste).
export async function loadEventById(eventId) {
  if (!eventId) return null;
  const read = (columns) => supabase.from("events_directory").select(columns).eq("id", eventId).eq("status", "published").maybeSingle();
  let { data, error } = await read(`${BY_ID_EVENT_COLUMNS}, organizer`);
  if (error) ({ data, error } = await read(BY_ID_EVENT_COLUMNS));
  if (error) {
    console.error("loadEventById:", error);
    return null;
  }
  if (!data) return null;
  const event = rowToEvent(data);
  if (event.place) return { ...event, venue: event.place };
  const venues = await loadVenuesByIds([event.venueId]);
  return venues.length > 0 ? { ...event, venue: venues[0] } : null;
}

/* ---------------- PARTICIPATION : TROIS ÉTATS (SQL 8, puis SQL 11) ----------------
   Décidé par Mehdi le 2026-12-23 (le verre qui se remplit, décidé le 2026-12-22, rendait mal en vrai) : trois réponses, « On Fire ! » (niveau 2), « Rappel » (niveau 1)
   et « Nope ! » (niveau 0, enregistré pour que le bouton reste allumé, jamais listé ni compté) ; aucune ligne = pas de réponse. Table `event_participations` fermée, tout passe par
   les fonctions `set_event_participation`, `get_event_participation` et `get_event_participants` (voir docs/DATABASE.md, « BibaCal »).
   Avant le SQL 11 le serveur connaissait trois niveaux (1 = peut-être, 2 = je compte y aller, 3 = j'y serai) : le niveau 3 est lu comme 2, pour que l'app fonctionne dans les deux cas. */

// Dans l'ordre d'affichage des pastilles. `icon` : nom d'icône de NavIcon.
export const PARTICIPATION_STATES = [
  { level: 2, key: "going", label: "On Fire !", icon: "flame" },
  { level: 1, key: "remind", label: "Rappel", icon: "bell" },
  { level: 0, key: "out", label: "Nope !", icon: "peace" },
];
export const participationLabel = (level) => (PARTICIPATION_STATES.find((l) => l.level === level) || {}).label || "";
const readLevel = (level) => (level == null ? null : Math.min(level, 2));

// Les nombres après un changement de réponse (sans repasser par le serveur) : « On Fire » = niveau 2, « Rappel » = niveau 1 ; « Nope ! » et pas de réponse ne comptent pas.
export function withParticipationLevel(participation, level) {
  const before = participation.myLevel;
  const count = (lvl, kind) => (kind === "going" ? (lvl === 2 ? 1 : 0) : lvl === 1 ? 1 : 0);
  return {
    ...participation,
    myLevel: level,
    goingCount: Math.max(0, participation.goingCount - count(before, "going") + count(level, "going")),
    maybeCount: Math.max(0, participation.maybeCount - count(before, "maybe") + count(level, "maybe")),
  };
}

// Ma réponse et les nombres : { myLevel (null = pas de réponse, 0 = Nope !, 1 = Rappel, 2 = On Fire !), goingCount, maybeCount }, ou null si la lecture échoue (par exemple tant que le script SQL 8 n'est pas lancé : l'écran ne montre rien).
export async function loadEventParticipation(eventId) {
  if (isPrivateEventId(eventId)) return loadPrivateEventParticipation(eventId);
  const { data, error } = await supabase.rpc("get_event_participation", { p_event_id: eventId });
  if (error) {
    console.error("loadEventParticipation:", error);
    return null;
  }
  const row = (data || [])[0];
  if (!row) return null;
  return { myLevel: readLevel(row.my_level), goingCount: row.going_count || 0, maybeCount: row.maybe_count || 0 };
}

// Pose (0 à 2), change ou retire (null) ma réponse. Rend { level } ou { error } : "ended" (événement terminé), "missing" (introuvable ou masqué) ou "failed".
export async function setEventParticipation(eventId, level) {
  if (isPrivateEventId(eventId)) return setPrivateEventParticipation(eventId, level);
  const { error } = await supabase.rpc("set_event_participation", { p_event_id: eventId, p_level: level });
  if (!error) return { level };
  console.error("setEventParticipation:", error);
  if (error.code === "P0001") return { error: "ended" };
  if (error.code === "P0002") return { error: "missing" };
  return { error: "failed" };
}

// Les participants : moi d'abord, puis mes Bibax confirmés, puis par niveau. Chaque ligne : { userId, level, isBibax, isMe, name, lastName, avatarUrl, username }.
// Le nom, la photo et le @nom se lisent à part (`get_profiles_basic`, `get_usernames_by_ids`) ; un compte sans fiche lisible reste dans la liste, sans nom.
// Rend { participants, error } (error vrai si la lecture échoue : la liste est alors vide).
// L'ordre vient du serveur : moi toujours en premier, puis mes Bibax confirmés (On Fire ! puis Rappel puis Nope !), puis les autres On Fire !, puis les autres Rappel, puis les autres Nope ! ;
// dans chaque groupe, le plus ancien d'abord (voir docs/DATABASE.md, « Les Nope ! dans la liste des participants »).
// Le PRÉNOM vient de la liste elle-même (`first_name`, SQL 15 : le prénom du profil) et non de `get_profiles_basic.display_name`, qui vaut le surnom pour les comptes dont la règle d'affichage est
// « surnom » (« Med Alorchi » au lieu de « Mehdi Alorchi », constaté par Mehdi le 2026-12-23) ; avant le SQL 15, la colonne manque et on retombe sur `display_name`. Le nom de famille reste celui de
// `get_profiles_basic` (rendu seulement si la personne partage son nom).
// `includeOut` (la liste complète de l'écran Participants, onglets « Tous » et « Nope ! ») demande aussi les « Nope ! » (niveau 0) au serveur (`p_include_out`, SQL 14) ; sans lui
// (les petits ronds de la fiche), le serveur ne rend jamais de « Nope ! ». Avant le SQL 14, la fonction n'a pas ce paramètre : la demande échoue, on relit alors sans lui (la liste n'a pas de « Nope ! », l'onglet est vide).
export async function loadEventParticipants(eventId, { limit = 100, offset = 0, includeOut = false } = {}) {
  if (isPrivateEventId(eventId)) return loadPrivateEventParticipants(eventId, { limit, offset, includeOut });
  const args = { p_event_id: eventId, p_limit: limit, p_offset: offset };
  let { data, error } = await supabase.rpc("get_event_participants", includeOut ? { ...args, p_include_out: true } : args);
  if (error && includeOut) ({ data, error } = await supabase.rpc("get_event_participants", args));
  if (error) {
    console.error("loadEventParticipants:", error);
    return { participants: [], error: true };
  }
  const rows = (data || []).filter((r) => r.level >= (includeOut ? 0 : 1)).map((r) => ({ userId: r.user_id, level: readLevel(r.level), isBibax: !!r.is_bibax, isMe: !!r.is_me, firstName: r.first_name || "" }));
  return withParticipantProfiles(rows);
}

// Donne à des lignes de participants leur nom, leur photo et leur @nom (lecture à part, voir plus haut). Rend { participants, error: false }.
async function withParticipantProfiles(rows) {
  if (rows.length === 0) return { participants: [], error: false };
  const { data: profiles, error: profilesError } = await supabase.rpc("get_profiles_basic", { p_ids: rows.map((r) => r.userId) });
  if (profilesError) console.error("loadEventParticipants (profils):", profilesError);
  const byId = Object.fromEntries((profiles || []).map((p) => [p.id, p]));
  const withNames = rows.map((r) => ({ ...r, name: r.firstName || (byId[r.userId] || {}).display_name || "", lastName: (byId[r.userId] || {}).last_name || "", avatarUrl: (byId[r.userId] || {}).avatar_url || null }));
  return { participants: await attachUsernames(withNames), error: false };
}

/* ---------------- RAPPEL « RAPPELLE-MOI » (SQL 12 et 13) ----------------
   Décidé par Mehdi le 2026-12-23 : pour qu'un « Rappel » ne reste pas indéfiniment sans réponse, l'app rappelle à la personne de trancher, au délai qu'elle a choisi
   (Paramètres > Fonctionnalités > BibaCal). Le serveur programme le rappel quand on choisit « Rappel » (`event_participations.remind_at`), une tâche planifiée l'envoie
   (notification dans le fil de type `event_reminder` et/ou Push, selon le réglage), et la notification propose On Fire ! / Sans moi / Reporter (voir docs/DATABASE.md, « BibaCal »).
   Depuis le SQL 27 (2026-12-25) le même rappel existe pour un événement PRIVÉ : la notification a le même type et la même forme, son `entityId` commence par « pevent- » ;
   `respond_event_reminder` répond aux deux sortes d'événement et le fil ajoute un petit cadenas (voir docs/BIBACAL-EVENEMENTS-PRIVES.md). */

// Les délais, du plus long au plus court (heures avant le début) : « Reporter » descend d'un cran dans cette échelle, puis, depuis 24 heures, mène au rappel de 3 heures (SQL 31 et 37), qui n'est pas un réglage mais un dernier palier.
export const REMINDER_DELAYS = [
  { hours: 168, label: "Une semaine avant" },
  { hours: 72, label: "3 jours avant" },
  { hours: 24, label: "24 heures avant" },
];
export const REMINDER_DEFAULT_HOURS = 72;
// La façon d'être prévenu : dans le fil de notifications de l'app, Push seul, ou les deux.
export const REMINDER_STYLES = [
  { key: "app", label: "Dans l'app" },
  { key: "push", label: "Push" },
  { key: "app_push", label: "Dans l'app + Push" },
];
export const REMINDER_DEFAULT_STYLE = "app_push";
export const reminderStyleHasPush = (style) => style === "push" || style === "app_push";

// « Jeudi 24 décembre à 21:00 » (heure de Bruxelles).
export const formatReminderWhen = (date) => `${formatDayLong(date)} à ${formatTime(date)}`;
// Le début de l'événement dans la ligne d'un rappel : « Jeudi 24 décembre à 21:00 » ; « Samedi 26 décembre, toute la journée » pour un événement « Sans heure » (SQL 18, 2026-12-23).
export const formatReminderEventWhen = (info) => (info.noHours ? `${formatDayLong(info.startsAt)}, toute la journée` : formatReminderWhen(info.startsAt));

// Enregistre les deux réglages (et reprogramme les rappels pas encore envoyés, côté serveur). Rend { ok } ou { error }.
export async function setBibaCalReminderSettings(hours, style) {
  const { error } = await supabase.rpc("set_bibacal_reminder_settings", { p_hours: hours, p_style: style });
  if (!error) return { ok: true };
  console.error("setBibaCalReminderSettings:", error);
  return { error: "failed" };
}

// Réglage « Événements privés » (Paramètres > Notifications ; SQL 25 et 30, colonne `notif_event_invitations`, vrai par défaut ; s'appelait « Invitations d'événements ») : la personne reçoit-elle une alerte sur son téléphone quand un Bibax l'invite à un événement privé, le modifie ou l'annule ?
// Enregistré par `set_notif_event_invitations`, jamais par la sauvegarde générale du profil. Rend { ok } ou { error }.
export async function setNotifEventInvitations(on) {
  const { error } = await supabase.rpc("set_notif_event_invitations", { p_on: on === true });
  if (!error) return { ok: true };
  console.error("setNotifEventInvitations:", error);
  return { error: "failed" };
}

// L'affichage de départ de BibaCal (décidé par Mehdi le 2026-12-24) : « Liste » (par défaut) ou « Carte » ; réglage du compte (SQL 20, colonne `bibacal_default_view`).
export const CAL_VIEWS = [
  { key: "list", label: "Liste" },
  { key: "map", label: "Carte" },
];
export const CAL_DEFAULT_VIEW = "list";
export const normalizeCalView = (value) => (value === "map" ? "map" : CAL_DEFAULT_VIEW);

// Enregistre l'affichage par défaut (`set_bibacal_default_view`). Rend { ok } ou { error }.
export async function setBibaCalDefaultView(view) {
  const { error } = await supabase.rpc("set_bibacal_default_view", { p_view: view });
  if (!error) return { ok: true };
  console.error("setBibaCalDefaultView:", error);
  return { error: "failed" };
}

// Le rayon de recherche de BibaCal : de 5 à 100 km (100 km : le plafond de `get_nearby_events`), par pas de 5 ; 25 km tant qu'on n'a rien choisi.
// Le rayon par défaut est un réglage du compte (décidé par Mehdi le 2026-12-24 ; SQL 21, colonne `bibacal_default_radius_km`).
export const CAL_RADIUS = { min: 5, max: 100, step: 5, default: 25 };
export const normalizeCalRadius = (value) => {
  const km = Number(value);
  return Number.isInteger(km) && km >= CAL_RADIUS.min && km <= CAL_RADIUS.max && km % CAL_RADIUS.step === 0 ? km : CAL_RADIUS.default;
};

// Enregistre le rayon par défaut (`set_bibacal_default_radius`). Rend { ok } ou { error }.
export async function setBibaCalDefaultRadius(km) {
  const { error } = await supabase.rpc("set_bibacal_default_radius", { p_km: km });
  if (!error) return { ok: true };
  console.error("setBibaCalDefaultRadius:", error);
  return { error: "failed" };
}

// « Reprendre le dernier rayon / affichage sélectionné » (décidé par Mehdi le 2026-12-24 ; SQL 22, colonnes `bibacal_radius_follow` et `bibacal_view_follow`) :
// interrupteur allumé, chaque nouveau choix fait dans BibaCal devient le rayon (ou l'affichage) par défaut du compte. Rendent { ok } ou { error }.
export async function setBibaCalRadiusFollow(on) {
  const { error } = await supabase.rpc("set_bibacal_radius_follow", { p_on: on });
  if (!error) return { ok: true };
  console.error("setBibaCalRadiusFollow:", error);
  return { error: "failed" };
}
export async function setBibaCalViewFollow(on) {
  const { error } = await supabase.rpc("set_bibacal_view_follow", { p_on: on });
  if (!error) return { ok: true };
  console.error("setBibaCalViewFollow:", error);
  return { error: "failed" };
}

// La notification d'un rappel porte, en JSON dans `post_preview`, le début de l'événement (`s`), le palier atteint en heures (`h` : 168, 72, 24, ou 3 pour le rappel de sécurité du SQL 31) et, depuis le SQL 18, le mode d'heure (`m` : « day » = événement « Sans heure »).
// Rend { startsAt, hours, noHours } ou null.
export function parseReminderInfo(postPreview) {
  try {
    const info = JSON.parse(postPreview);
    const startsAt = new Date(info.s);
    if (Number.isNaN(startsAt.getTime())) return null;
    return { startsAt, hours: Number(info.h) || 24, noHours: info.m === "day" };
  } catch {
    return null;
  }
}

// Répond à une notification de rappel : action « going » (On Fire !), « out » (Sans moi) ou « postpone » (reporter d'un palier).
// Rend { remindAt } (une date après un report, sinon null) ou { error } : "none" (plus de report possible), "gone" (notification introuvable) ou "failed".
export async function respondEventReminder(notificationId, action) {
  const { data, error } = await supabase.rpc("respond_event_reminder", { p_notification_id: notificationId, p_action: action });
  if (!error) return { remindAt: data ? new Date(data) : null };
  console.error("respondEventReminder:", error);
  if (error.code === "55000") return { error: "none" };
  if (error.code === "P0002") return { error: "gone" };
  return { error: "failed" };
}

/* ---------------- ÉVÉNEMENTS PRIVÉS (SQL 23 : tables fermées `private_events` et `private_event_invitees`) ----------------
   Décidé par Mehdi le 2026-12-24 (cadrage : docs/BIBACAL-EVENEMENTS-PRIVES.md) : un compte crée un événement privé (anniversaire, soirée entre amis…) ; seuls son créateur et ses invités le voient.
   Il n'entre JAMAIS dans `events_directory` ni dans `get_nearby_events` : tout passe par `create_private_event`, `get_my_private_events` et `get_private_event` (aucune lecture directe).
   Étape 1 (SQL 23) : le créateur seul ; les invitations viennent au SQL 24. Un événement privé a la même forme qu'un événement public (la liste et la fiche le lisent pareil),
   avec `isPrivate: true`, `isMine`, `status` (« active », « cancelled » ou « hidden » : masqué par la modération, SQL 33, vu par son seul organisateur), `createdBy` et `myLevel`. Il n'a pas de catégorie, pas de lien, pas de distance. */

export const PRIVATE_EVENT_LIMITS = { title: 80, description: 1000, place: 200 };

// L'heure de Bruxelles d'une date « AAAA-MM-JJ » et d'une heure « HH:MM » saisies dans les champs de l'écran : rend le Date (instant) correspondant, ou null si la saisie est incomplète.
// Le décalage de Bruxelles (heure d'hiver ou d'été) se lit sur l'instant calculé, deux passes suffisent autour des changements d'heure ; une heure qui n'existe pas (le saut du printemps) est avancée d'une heure.
const zoneTimeParts = new Intl.DateTimeFormat("en-GB", { timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const zoneOffsetMs = (instant) => {
  const parts = Object.fromEntries(zoneTimeParts.formatToParts(instant).map((p) => [p.type, p.value]));
  const asUtc = Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day), Number(parts.hour), Number(parts.minute));
  return asUtc - Math.floor(instant.getTime() / 60000) * 60000;
};
export function brusselsDateTime(dateText, timeText) {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateText || "");
  const t = /^(\d{2}):(\d{2})$/.exec(timeText || "");
  if (!d || !t) return null;
  const wall = Date.UTC(Number(d[1]), Number(d[2]) - 1, Number(d[3]), Number(t[1]), Number(t[2]));
  let instant = new Date(wall - zoneOffsetMs(new Date(wall)));
  instant = new Date(wall - zoneOffsetMs(instant));
  return Number.isNaN(instant.getTime()) ? null : instant;
}

// La date du jour à Bruxelles, au format des champs « date » (« AAAA-MM-JJ »).
export const todayInputDate = (now = new Date()) => dayKey(now);

// La bande d'un événement privé sans image ni couverture de lieu (la fiche montre toujours une bande 3:1 ; décidé par Mehdi le 2026-12-24) : un dégradé sobre pris dans une petite palette,
// toujours le même pour un même événement (choisi d'après son identifiant). Rien n'est envoyé ni stocké : l'app le dessine. Rend { from, to } (deux couleurs).
const PRIVATE_BAND_PALETTE = [
  { from: "#123A2A", to: "#0B1B2E" },
  { from: "#0F3A4A", to: "#0B1B2E" },
  { from: "#3A1840", to: "#0B1B2E" },
  { from: "#3A2A12", to: "#0B1B2E" },
  { from: "#1C2F5A", to: "#0B1B2E" },
  { from: "#3A1226", to: "#0B1B2E" },
];
export function privateEventBand(eventId) {
  let hash = 0;
  for (const ch of String(eventId || "")) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return PRIVATE_BAND_PALETTE[hash % PRIVATE_BAND_PALETTE.length];
}

// Un événement privé (ligne de `get_my_private_events` / `get_private_event`) sans son lieu. Un lieu écrit à la main devient un faux lieu (`place`), comme un « autre endroit » public ;
// sans lieu du tout, le faux lieu est vide (la fiche n'affiche alors pas de cadre du lieu).
function rowToPrivateEvent(row) {
  const placeText = typeof row.place_text === "string" ? row.place_text.trim() : "";
  return {
    id: row.id,
    venueId: row.venue_id || null,
    place: row.venue_id ? null : { id: null, isPlace: true, name: placeText, streetName: "", streetNumber: "", postalCode: "", city: "", village: null, country: "Belgique", profilePhotoUrl: null, avatarEmoji: null },
    placeText,
    title: row.title,
    description: row.description || "",
    categories: [],
    startsAt: new Date(row.starts_at),
    endsAt: row.ends_at ? new Date(row.ends_at) : null,
    timeMode: "hours",
    linkUrl: "",
    imageUrl: row.image_url || null,
    organizer: "",
    distanceMeters: null,
    lat: typeof row.lat === "number" ? row.lat : null,
    lng: typeof row.lng === "number" ? row.lng : null,
    isPrivate: true,
    isMine: !!row.is_mine,
    createdBy: row.created_by,
    status: row.status === "cancelled" ? "cancelled" : row.status === "hidden" ? "hidden" : "active",
    myLevel: readLevel(row.my_level),
  };
}

// Donne leur lieu à des événements privés (le lieu de BibAtlas relu par `loadVenuesByIds`) ; un événement dont le lieu ne se laisse pas relire garde son texte (ou rien) : il n'est jamais écarté.
async function withPrivateVenues(events) {
  const venueIds = events.filter((e) => e.venueId).map((e) => e.venueId);
  const venues = venueIds.length > 0 ? await loadVenuesByIds(venueIds) : [];
  const venueById = new Map(venues.map((v) => [v.id, v]));
  return events.map((e) => {
    const emptyPlace = { id: null, isPlace: true, name: e.placeText || "", streetName: "", streetNumber: "", postalCode: "", city: "", village: null, country: "Belgique", profilePhotoUrl: null, avatarEmoji: null };
    return { ...e, venue: e.place || venueById.get(e.venueId) || emptyPlace };
  });
}

// Mes événements privés à venir (créés ou reçus), du plus proche au plus lointain, sans rayon. Rend { events, error }. Tant que le SQL 23 n'est pas lancé, la lecture échoue : { events: [], error: true } (la liste n'en parle pas).
export async function loadMyPrivateEvents({ limit = 100 } = {}) {
  const { data, error } = await supabase.rpc("get_my_private_events", { p_limit: limit });
  if (error) {
    console.error("loadMyPrivateEvents:", error);
    return { events: [], error: true };
  }
  return { events: await withPrivateVenues((data || []).map(rowToPrivateEvent)), error: false };
}

// La raison que la modération a donnée en masquant un événement privé (SQL 34, décidé par Mehdi le 2026-12-27) : lue par son organisateur seulement, pour l'afficher sous « Masqué par la modération ».
// Rend le texte, ou null (pas de raison, pas masqué, pas l'organisateur, ou lecture impossible).
export async function loadPrivateEventHiddenReason(eventId) {
  if (!eventId) return null;
  const { data, error } = await supabase.rpc("get_private_event_hidden_reason", { p_id: eventId });
  if (error) {
    console.error("loadPrivateEventHiddenReason:", error);
    return null;
  }
  return typeof data === "string" && data.trim() ? data.trim() : null;
}

// L'état de MON événement privé masqué par la modération (SQL 36, décidé par Mehdi le 2026-12-27) : { reason, reviewPending, wasCancelled, available } ou null (pas masqué, pas l'organisateur, ou lecture impossible).
// `reason` : la raison donnée par la modération (ou null) ; `reviewPending` : une modification faite par l'organisateur attend la modération ; `wasCancelled` : l'organisateur l'a annulé pendant le masquage.
// `available` : faux quand le script SQL 36 n'est pas encore lancé : on relit alors seulement la raison (SQL 34) et la fiche ne propose ni le crayon ni la croix, que le serveur refuserait.
export async function loadPrivateEventHiddenInfo(eventId) {
  if (!eventId) return null;
  const { data, error } = await supabase.rpc("get_private_event_hidden_info", { p_id: eventId });
  if (error) {
    const reason = await loadPrivateEventHiddenReason(eventId);
    return reason ? { reason, reviewPending: false, wasCancelled: false, available: false } : null;
  }
  const row = Array.isArray(data) ? data[0] : data;
  if (!row) return null;
  const reason = typeof row.hidden_reason === "string" && row.hidden_reason.trim() ? row.hidden_reason.trim() : null;
  return { reason, reviewPending: row.review_pending === true, wasCancelled: row.was_cancelled === true, available: true };
}

// La fiche d'un événement privé par son identifiant : l'événement, ou null s'il n'existe pas, si je n'y suis pas invité ou si la lecture échoue.
export async function loadPrivateEventById(eventId) {
  if (!eventId) return null;
  const { data, error } = await supabase.rpc("get_private_event", { p_id: eventId });
  if (error) {
    console.error("loadPrivateEventById:", error);
    return null;
  }
  const row = (data || [])[0];
  if (!row) return null;
  return (await withPrivateVenues([rowToPrivateEvent(row)]))[0];
}

// Crée un événement privé. `input` : { title, description, startsAt (Date), endsAt (Date ou null), venueId (ou null), placeText (ou "") }.
// Rend { id } ou { error } : "title" (titre vide ou trop long), "text" (description ou lieu trop longs), "dates" (début manquant ou fin avant le début), "ended" (déjà terminé), "limit" (déjà 20 à venir),
// "venue" (lieu introuvable), "login" (pas connecté) ou "failed".
export async function createPrivateEvent(input) {
  const { data, error } = await supabase.rpc("create_private_event", {
    p_title: input.title,
    p_description: input.description || null,
    p_starts_at: input.startsAt ? input.startsAt.toISOString() : null,
    p_ends_at: input.endsAt ? input.endsAt.toISOString() : null,
    p_venue_id: input.venueId || null,
    p_place_text: input.placeText || null,
  });
  if (!error) return { id: data };
  console.error("createPrivateEvent:", error);
  if (error.code === "28000") return { error: "login" };
  if (error.code === "P0002") return { error: "venue" };
  if (error.code === "P0001") return { error: /20/.test(error.message || "") ? "limit" : "ended" };
  if (error.code === "22023") {
    const message = error.message || "";
    if (/Titre/.test(message)) return { error: "title" };
    if (/Description|lieu/.test(message)) return { error: "text" };
    return { error: "dates" };
  }
  return { error: "failed" };
}

/* ---------------- ÉVÉNEMENTS PRIVÉS : INVITATIONS ET RÉPONSES (SQL 24) ----------------
   Décidé par Mehdi le 2026-12-25 (cadrage : docs/BIBACAL-EVENEMENTS-PRIVES.md, « Ce que le SQL 24 change au cadrage »).
   Le créateur invite ses Bibax confirmés (300 invités au plus, sans compter le créateur) ; un invité répond comme sur un événement public (On Fire !, Rappel, Nope !) et peut retirer sa réponse.
   Le créateur ne répond pas (il est présent d'office). Les trois fonctions de lecture et de réponse de l'événement public (`loadEventParticipation`, `setEventParticipation`, `loadEventParticipants`)
   renvoient ici : l'écran ne fait pas la différence. Un identifiant d'événement privé commence par « pevent- ». */

export const PRIVATE_EVENT_ID_PREFIX = "pevent-";
export const isPrivateEventId = (id) => typeof id === "string" && id.startsWith(PRIVATE_EVENT_ID_PREFIX);
export const PRIVATE_EVENT_MAX_INVITEES = 300;

// Rend { myLevel, goingCount, maybeCount, outCount, pendingCount, isMine } ou null (lecture impossible, ou je ne suis ni créateur ni invité).
// `outCount` (Nope !) et `pendingCount` (sans réponse) ne sont donnés qu'au créateur : null pour un invité, qui ne voit jamais qui a dit non ni qui n'a pas répondu.
async function loadPrivateEventParticipation(eventId) {
  const { data, error } = await supabase.rpc("get_private_event_participation", { p_id: eventId });
  if (error) {
    console.error("loadPrivateEventParticipation:", error);
    return null;
  }
  const row = (data || [])[0];
  if (!row) return null;
  return {
    myLevel: readLevel(row.my_level),
    goingCount: row.going_count || 0,
    maybeCount: row.maybe_count || 0,
    outCount: row.out_count == null ? null : row.out_count,
    pendingCount: row.pending_count == null ? null : row.pending_count,
    isMine: !!row.is_mine,
  };
}

// Pose (0 à 2), change ou retire (null) la réponse d'un invité. Rend { level } ou { error } : "ended" (événement terminé), "cancelled" (événement annulé), "missing" (introuvable ou pas invité),
// "organizer" (le créateur ne répond pas) ou "failed".
async function setPrivateEventParticipation(eventId, level) {
  const { error } = await supabase.rpc("set_private_event_participation", { p_id: eventId, p_level: level });
  if (!error) return { level };
  console.error("setPrivateEventParticipation:", error);
  if (error.code === "P0001") return { error: /annul/i.test(error.message || "") ? "cancelled" : "ended" };
  if (error.code === "P0002") return { error: "missing" };
  if (error.code === "22023") return { error: /organisateur/i.test(error.message || "") ? "organizer" : "failed" };
  return { error: "failed" };
}

// Les participants d'un événement privé : l'invité ne voit que ceux qui ont répondu On Fire ! ou Rappel (jamais un Nope !, jamais un « sans réponse ») ; le créateur voit tout le monde,
// y compris les Nope ! (niveau 0) et ceux qui n'ont pas répondu (niveau null). L'ordre vient du serveur : moi d'abord, puis mes Bibax, puis par niveau. `includeOut` ne change rien ici : le serveur décide.
async function loadPrivateEventParticipants(eventId, { limit = 100, offset = 0 } = {}) {
  const { data, error } = await supabase.rpc("get_private_event_participants", { p_id: eventId, p_limit: limit, p_offset: offset });
  if (error) {
    console.error("loadPrivateEventParticipants:", error);
    return { participants: [], error: true };
  }
  const rows = (data || []).map((r) => ({ userId: r.user_id, level: readLevel(r.level), isBibax: !!r.is_bibax, isMe: !!r.is_me, firstName: r.first_name || "" }));
  return withParticipantProfiles(rows);
}

// Les identifiants de tous ceux qui sont déjà invités (créateur seulement : lit toutes les pages du serveur, 200 par page). Rend un Set d'identifiants, ou null si la lecture échoue.
export async function loadPrivateEventInviteeIds(eventId) {
  const ids = new Set();
  for (let offset = 0; offset < 1000; offset += 200) {
    const { data, error } = await supabase.rpc("get_private_event_participants", { p_id: eventId, p_limit: 200, p_offset: offset });
    if (error) {
      console.error("loadPrivateEventInviteeIds:", error);
      return null;
    }
    (data || []).forEach((r) => ids.add(r.user_id));
    if ((data || []).length < 200) break;
  }
  return ids;
}

// Invite des Bibax à un événement privé (créateur seulement). Le serveur ignore sans erreur ceux qui ne sont pas des Bibax confirmés, les doublons, les déjà invités et les comptes bloqués.
// Rend { invited } (le nombre de personnes réellement invitées) ou { error } : "login", "missing" (introuvable ou ce n'est pas mon événement), "cancelled", "ended", "limit" (plus de 300 invités) ou "failed".
export async function inviteToPrivateEvent(eventId, userIds) {
  const ids = Array.from(new Set((userIds || []).filter(Boolean)));
  if (ids.length === 0) return { invited: 0 };
  const { data, error } = await supabase.rpc("invite_to_private_event", { p_id: eventId, p_user_ids: ids });
  if (!error) return { invited: Number(data) || 0 };
  console.error("inviteToPrivateEvent:", error);
  if (error.code === "28000") return { error: "login" };
  if (error.code === "P0002") return { error: "missing" };
  if (error.code === "P0001") {
    const message = error.message || "";
    if (/annul/i.test(message)) return { error: "cancelled" };
    if (/termin/i.test(message)) return { error: "ended" };
    return { error: "limit" };
  }
  if (error.code === "22023") return { error: "limit" };
  return { error: "failed" };
}

/* ---------------- ÉVÉNEMENTS PRIVÉS : BIBACLUB, MODIFIER, ANNULER, RETIRER UN INVITÉ (SQL 26) ----------------
   Décidé par Mehdi le 2026-12-25 (cadrage : docs/BIBACAL-EVENEMENTS-PRIVES.md, « Ce que le SQL 26 change au cadrage »). Le script 26 est LANCÉ (6 contrôles conformes).
   Inviter un BibaClub = inviter d'un coup tous ses membres actifs (le serveur ignore le créateur, les comptes bloqués et les déjà invités). Modifier remplace le début, la fin, le lieu et son texte.
   Annuler garde la fiche lisible (« Annulé »). Retirer un invité ne le prévient pas. */

// Mes BibaClub (où je suis membre actif), pour les inviter à un événement : [{ id, name, photoUrl }] triés par nom, ou [] (pas connecté, aucun club, lecture impossible).
export async function loadMyClubsToInvite() {
  const { data: auth } = await supabase.auth.getSession();
  const userId = auth && auth.session && auth.session.user ? auth.session.user.id : null;
  if (!userId) return [];
  const { data, error } = await supabase.from("biba_club_members").select("biba_clubs(id, name, photo_url)").eq("user_id", userId).eq("status", "active");
  if (error) {
    console.error("loadMyClubsToInvite:", error);
    return [];
  }
  const seen = new Set();
  return (data || [])
    .map((r) => r.biba_clubs)
    .filter((c) => c && c.id && !seen.has(c.id) && seen.add(c.id))
    .map((c) => ({ id: c.id, name: c.name || "BibaClub", photoUrl: c.photo_url || null }))
    .sort((a, b) => a.name.localeCompare(b.name, "fr", { sensitivity: "base" }));
}

// Les erreurs communes aux quatre fonctions du script 26 : "login", "missing" (introuvable, ou ce n'est pas mon événement), "cancelled", "ended" ou "failed".
function privateEventError(error) {
  if (error.code === "28000") return "login";
  if (error.code === "P0002") return "missing";
  if (error.code === "P0001") return /annul/i.test(error.message || "") ? "cancelled" : "ended";
  return "failed";
}

// Invite tous les membres actifs d'un BibaClub (créateur de l'événement et membre actif du club seulement). Rend { invited } (le nombre de personnes réellement invitées, 0 si tous l'étaient déjà)
// ou { error } : "login", "missing" (événement ou club introuvable, ou je ne suis pas membre du club), "cancelled", "ended", "limit" (plus de 300 invités) ou "failed".
export async function inviteClubToPrivateEvent(eventId, clubId) {
  const { data, error } = await supabase.rpc("invite_club_to_private_event", { p_id: eventId, p_club_id: clubId });
  if (!error) return { invited: Number(data) || 0 };
  console.error("inviteClubToPrivateEvent:", error);
  if (error.code === "P0001" && !/annul|termin/i.test(error.message || "")) return { error: "limit" };
  if (error.code === "22023") return { error: "failed" };
  return { error: privateEventError(error) };
}

// Modifie un événement privé (créateur seulement). `input` comme à la création : { title, description, startsAt, endsAt (ou null), venueId (ou null), placeText (ou "") } ; tout est remplacé par ces valeurs.
// Rend { ok: true } ou { error } : "title", "text", "dates", "login", "missing" (événement introuvable), "venue" (lieu introuvable), "cancelled", "ended" (l'événement est terminé), "newEnded" (les nouvelles dates sont déjà passées) ou "failed".
export async function updatePrivateEvent(eventId, input) {
  const { error } = await supabase.rpc("update_private_event", {
    p_id: eventId,
    p_title: input.title,
    p_description: input.description || null,
    p_starts_at: input.startsAt ? input.startsAt.toISOString() : null,
    p_ends_at: input.endsAt ? input.endsAt.toISOString() : null,
    p_venue_id: input.venueId || null,
    p_place_text: input.placeText || null,
  });
  if (!error) return { ok: true };
  console.error("updatePrivateEvent:", error);
  const message = error.message || "";
  if (error.code === "28000") return { error: "login" };
  if (error.code === "P0002") return { error: /lieu/i.test(message) ? "venue" : "missing" };
  if (error.code === "P0001") {
    if (/annul/i.test(message)) return { error: "cancelled" };
    return { error: /d[ée]j[àa]/i.test(message) ? "newEnded" : "ended" };
  }
  if (error.code === "22023") {
    if (/Titre/.test(message)) return { error: "title" };
    if (/Description|lieu/.test(message)) return { error: "text" };
    return { error: "dates" };
  }
  return { error: "failed" };
}

// Attache, remplace ou retire (`url` vide) l'image d'un événement privé (créateur seulement, événement ni annulé ni terminé ; SQL 28). `url` : l'adresse rendue par uploadPrivateEventImage (sharedDirectories.js).
// Personne n'est prévenu d'un changement d'image. Rend { ok: true } ou { error } : "login", "missing" (événement introuvable, ou pas à moi), "cancelled", "ended" ou "failed".
export async function setPrivateEventImage(eventId, url) {
  const { error } = await supabase.rpc("set_private_event_image", { p_id: eventId, p_image_url: url || null });
  if (!error) return { ok: true };
  console.error("setPrivateEventImage:", error);
  return { error: privateEventError(error) };
}

// Le BibaRoom lié à un événement privé (SQL 32). Rend { code, failed } : `code` = les 6 caractères du BibaRoom, ou null (pas de BibaRoom, ou pas le droit de le voir : le serveur ne le rend qu'à l'organisateur
// et aux invités qui ont répondu « On Fire ! » ou « Rappel », tant que l'événement n'est ni annulé ni terminé) ; `failed` = vrai si la lecture échoue (par exemple tant que le script SQL 32 n'est pas
// lancé) : la fiche n'affiche alors aucune ligne BibaRoom, pas même « Créer », pour ne jamais créer un BibaRoom qui ne pourrait pas être lié.
export async function loadPrivateEventRoomCode(eventId) {
  if (!eventId) return { code: null, failed: false };
  const { data, error } = await supabase.rpc("get_private_event_room", { p_id: eventId });
  if (error) {
    console.error("loadPrivateEventRoomCode:", error);
    return { code: null, failed: true };
  }
  return { code: typeof data === "string" && data ? data : null, failed: false };
}

// Lie un BibaRoom (le salon doit déjà exister et l'organisateur en être participant) à son événement privé, une fois pour toutes (un seul BibaRoom par événement, un BibaRoom pour un seul événement).
// Relier deux fois le même ne change rien. Rend { ok: true } ou { error } : "login", "missing" (événement ou BibaRoom introuvable, ou ce n'est pas mon événement), "cancelled", "ended", "taken" (l'événement
// a déjà un autre BibaRoom, ou ce BibaRoom est déjà lié à un autre événement) ou "failed".
export async function setPrivateEventRoom(eventId, code) {
  const { error } = await supabase.rpc("set_private_event_room", { p_id: eventId, p_code: code });
  if (!error) return { ok: true };
  console.error("setPrivateEventRoom:", error);
  if (error.code === "P0001" && /d[ée]j[àa]/i.test(error.message || "")) return { error: "taken" };
  if (error.code === "22023") return { error: "failed" };
  return { error: privateEventError(error) };
}

// Les invités d'un événement privé avec leur réponse, pour pré-remplir un BibaRoom (organisateur seulement : lit toutes les pages du serveur, 200 par page).
// Rend [{ userId, level }] (level : null sans réponse, 0 Nope, 1 Rappel, 2 On Fire), ou null si la lecture échoue.
export async function loadPrivateEventGuests(eventId) {
  const guests = [];
  for (let offset = 0; offset < 1000; offset += 200) {
    const { data, error } = await supabase.rpc("get_private_event_participants", { p_id: eventId, p_limit: 200, p_offset: offset });
    if (error) {
      console.error("loadPrivateEventGuests:", error);
      return null;
    }
    (data || []).forEach((r) => guests.push({ userId: r.user_id, level: readLevel(r.level) }));
    if ((data || []).length < 200) break;
  }
  return guests;
}

// Annule un événement privé (créateur seulement ; annuler deux fois ne change rien). La fiche reste lisible, « Annulé ». Un événement MASQUÉ par la modération peut aussi être annulé (SQL 36) : il reste masqué et personne n'est prévenu.
// Rend { ok: true } ou { error } : "login", "missing", "ended" ou "failed".
export async function cancelPrivateEvent(eventId) {
  const { error } = await supabase.rpc("cancel_private_event", { p_id: eventId });
  if (!error) return { ok: true };
  console.error("cancelPrivateEvent:", error);
  return { error: privateEventError(error) };
}

// Retire un invité d'un événement privé (créateur seulement ; la personne n'est pas prévenue). Rend { removed } (1, ou 0 si elle n'était plus invitée) ou { error } : "login", "missing", "cancelled", "ended", "self" ou "failed".
export async function removePrivateEventInvitee(eventId, userId) {
  const { data, error } = await supabase.rpc("remove_private_event_invitee", { p_id: eventId, p_user_id: userId });
  if (!error) return { removed: Number(data) || 0 };
  console.error("removePrivateEventInvitee:", error);
  if (error.code === "22023") return { error: "self" };
  return { error: privateEventError(error) };
}
