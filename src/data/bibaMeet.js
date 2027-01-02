import { supabase } from "../supabaseClient.js";
import { dayKey, formatTime, formatDayMedium } from "./bibaCal.js";

/* ---------------- BIBAMEET : RENCONTRER DE NOUVELLES PERSONNES AUTOUR D'UN VERRE ----------------
   Voir docs/BIBAMEET.md. Tout passe par des fonctions du serveur (les tables `meet_*` sont fermées) : `meet_get_state` lit l'état de la personne,
   `meet_open` l'ouvre (première ouverture : date de naissance confirmée puis verrouillée, règles acceptées, intentions, distance).
   Le serveur répond par des codes courts « meet_… » quand il refuse ; l'app les traduit (`meetErrorText`), elle n'affiche jamais un code tel quel. */

export const MEET_INTENTS = [
  { key: "amical", label: "Amical" },
  { key: "pro", label: "Pro" },
  { key: "rencard", label: "Rencard" },
];
// La distance choisie par la personne (le serveur refuse tout ce qui sort de 10 à 50 km).
export const MEET_RADIUS = { min: 10, max: 50, step: 5, default: 30 };
export const MEET_ADULT_AGE = 18;

const TEXTS = {
  meet_under_age: "BibaMeet est réservé\naux personnes de 18 ans et plus.",
  meet_birth_invalid: "Cette date de naissance\nn'est pas valable.",
  meet_birth_locked: "Ta date de naissance est déjà confirmée.\nElle ne peut plus changer.",
  meet_not_allowed: "BibaMeet n'est pas disponible\npour ce compte.",
};
export const MEET_FAILED = "Impossible pour le moment.\nRéessaie dans un instant.";

// Le code « meet_… » que le serveur a levé, ou null (panne de réseau, autre erreur).
const codeOf = (error) => {
  const message = error && typeof error.message === "string" ? error.message.trim() : "";
  return /^meet_[a-z_]+$/.test(message) ? message : null;
};

// Le texte à montrer pour un code du serveur (ou le message général).
export const meetErrorText = (code) => TEXTS[code] || MEET_FAILED;

// L'état de la personne : { opened, birthDate ("AAAA-MM-JJ" ou null), intents, radiusKm, visible, hasPhoto, canAct }, ou { error }.
function normalizeState(data) {
  return {
    opened: data.opened === true,
    birthDate: typeof data.birth_date === "string" ? data.birth_date : null,
    birthLocked: data.birth_locked === true,
    intents: Array.isArray(data.intents) ? data.intents.filter((k) => MEET_INTENTS.some((i) => i.key === k)) : ["amical", "pro"],
    radiusKm: Number.isInteger(data.radius_km) ? data.radius_km : MEET_RADIUS.default,
    visible: data.visible !== false,
    hasPhoto: data.has_photo === true,
    canAct: data.can_act === true,
  };
}

export async function loadMeetState() {
  const { data, error } = await supabase.rpc("meet_get_state");
  if (error || !data) {
    console.error("meet_get_state:", error);
    return { error: codeOf(error) || "failed" };
  }
  return { state: normalizeState(data) };
}

// Première ouverture. `birthDate` : « AAAA-MM-JJ » ; `intents` : les clés choisies ; `radiusKm` : de 10 à 50.
export async function openMeet(birthDate, intents, radiusKm) {
  const { data, error } = await supabase.rpc("meet_open", { p_birth_date: birthDate, p_intents: intents, p_radius: radiusKm });
  if (error || !data) {
    console.error("meet_open:", error);
    return { error: codeOf(error) || "failed" };
  }
  return { state: normalizeState(data) };
}

/* ---------------- LA LISTE DES PROPOSITIONS ---------------- */

// `meet_list_proposals` : les propositions que la personne peut voir (le serveur a déjà écarté les siennes, celles de ses Bibax, les personnes bloquées,
// les propositions masquées, complètes ou passées, et tout ce qui est hors de sa distance ou de ses intentions), les plus proches dans le temps d'abord.
// Jamais de distance : le serveur n'en donne pas. `intent` : une seule intention (un onglet).
function normalizeProposal(p) {
  const venue = p.venue || {};
  const seats = Number.isInteger(p.seats) ? p.seats : 1;
  const taken = Number.isInteger(p.seats_taken) ? p.seats_taken : 0;
  return {
    id: p.id,
    authorId: p.author_id,
    firstName: p.first_name || "",
    avatarUrl: p.avatar_url || null,
    age: Number.isInteger(p.age) ? p.age : null,
    city: p.city || null,
    commonBibax: Number.isInteger(p.common_bibax) ? p.common_bibax : 0,
    venueId: venue.id || null,
    venueName: venue.name || "",
    venueCity: venue.city || null,
    startsAt: new Date(p.starts_at),
    intent: p.intent,
    noAlcohol: p.no_alcohol === true,
    note: p.note || null,
    seats,
    seatsLeft: Math.max(seats - taken, 0),
    myRequest: p.my_request || null,
  };
}

export async function loadMeetProposals(intent) {
  const { data, error } = await supabase.rpc("meet_list_proposals", { p_intent: intent || null });
  if (error || !Array.isArray(data)) {
    console.error("meet_list_proposals:", error);
    return { error: codeOf(error) || "failed" };
  }
  return { proposals: data.map(normalizeProposal) };
}

// Le moment d'une proposition, en une ligne : « Aujourd'hui à 19:30 », « Demain à 18:00 », « Sam. 9 janv. à 18:00 » (heure de Bruxelles, comme le reste de l'app).
export function meetWhen(startsAt, now = new Date()) {
  const key = dayKey(startsAt);
  const todayKey = dayKey(now);
  const next = new Date(`${todayKey}T12:00:00Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  const day = key === todayKey ? "Aujourd'hui" : key === next.toISOString().slice(0, 10) ? "Demain" : formatDayMedium(startsAt);
  return `${day} à ${formatTime(startsAt)}`;
}

// « 1 place », « 2 places » : ce qu'il reste. Un Rencard n'a toujours qu'une place : on ne l'écrit pas.
export function meetSeatsText(proposal) {
  if (proposal.intent === "rencard") return null;
  return `${proposal.seatsLeft} ${proposal.seatsLeft > 1 ? "places" : "place"}`;
}
