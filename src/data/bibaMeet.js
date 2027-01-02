import { supabase } from "../supabaseClient.js";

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
