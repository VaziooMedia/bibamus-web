import { supabase } from "../supabaseClient.js";
import { dayKey, formatTime, formatDayMedium, formatDayLong } from "./bibaCal.js";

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
// Les trois seuils se règlent dans la Gestion (Fonctionnalités → BibaMeet) et arrivent avec l'état de la personne ; voici les valeurs de départ, aussi utilisées si le serveur ne les donne pas.
// Propositions à venir par personne (c13 : 3), demandes par 24 heures (5), jours à l'avance pour proposer un verre (c23 : 10).
export const MEET_LIMITS_DEFAULT = { activeProposals: 3, requestsPerDay: 5, horizonDays: 10 };
// Proposer un verre : un mot de 140 signes au plus, de 1 à 3 places (un Rencard : 1).
export const MEET_NOTE_MAX = 140;
export const MEET_SEATS_MAX = 3;

const TEXTS = {
  meet_under_age: "BibaMeet est réservé\naux personnes de 18 ans et plus.",
  meet_birth_invalid: "Cette date de naissance\nn'est pas valable.",
  meet_birth_locked: "Ta date de naissance est déjà confirmée.\nElle ne peut plus changer.",
  meet_not_allowed: "BibaMeet n'est pas disponible\npour ce compte.",
  meet_not_open: "BibaMeet n'est pas disponible\npour ce compte.",
  // Répondre à une proposition : elle a pu disparaître entre-temps (complète, annulée, masquée, passée), on a pu atteindre les 5 demandes par 24 heures,
  // la photo de profil manque, ou on a choisi de ne pas apparaître dans BibaMeet (réglage à venir).
  meet_not_found: "Cette proposition\nn'est plus disponible.",
  meet_photo_required: "Ajoute une photo de profil\npour répondre.",
  meet_hidden: "Tu as choisi de ne pas\napparaître dans BibaMeet.",
  // Proposer un verre.
  meet_venue_invalid: "Ce lieu n'est pas disponible.\nChoisis-en un autre.",
  meet_note_too_long: "Ton mot est trop long.\n140 signes au plus.",
  meet_intent_off: "Cette intention n'est pas\nactivée pour toi.",
  // Une intention coupée dans la Gestion : on ne peut plus la choisir ni proposer avec elle.
  meet_intent_unavailable: "Cette intention n'est plus\ndisponible.",
  // Mes propositions : accepter une demande quand toutes les places sont prises.
  meet_full: "Toutes les places\nsont prises.",
  // Le jour J : « Je suis arrivé » de 1 h avant à 6 h après, « Prévenir un Bibax de confiance » de 24 h avant à 12 h après (2 au plus), « Tout s'est bien passé » dès l'heure du rendez-vous.
  meet_too_early: "C'est trop tôt\npour ça.",
  meet_too_late: "C'est trop tard\npour ça.",
  meet_trusted_invalid: "Ce Bibax ne peut pas\nêtre prévenu.",
  meet_limit_trusted: "Tu as déjà prévenu\n2 Bibax de confiance.",
  // Signaler une personne de la rencontre.
  meet_report_invalid: "Tu ne peux pas signaler\ncette personne.",
};
// Des textes qui changent selon ce qu'on fait : en proposant, la photo manquante se dit « pour proposer » ; en répondant à une demande, « introuvable » parle de la demande.
const CONTEXT_TEXTS = {
  proposing: { meet_photo_required: "Ajoute une photo de profil\npour proposer." },
  request: { meet_not_found: "Cette demande\nn'est plus disponible." },
  // Le jour J et le signalement : la rencontre a pu être annulée ou masquée entre-temps.
  day: { meet_not_found: "Cette rencontre\nn'est plus disponible." },
};
export const MEET_FAILED = "Impossible pour le moment.\nRéessaie dans un instant.";

// Les seuils en vigueur, mis à jour à chaque lecture de l'état de la personne : les textes de refus disent le vrai nombre.
let meetLimits = MEET_LIMITS_DEFAULT;
export const getMeetLimits = () => meetLimits;
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const LIMIT_TEXTS = {
  meet_limit_requests: (l) => `Tu as déjà envoyé ${plural(l.requestsPerDay, "demande", "demandes")}\nces dernières 24 heures.\nRéessaie plus tard.`,
  meet_time_invalid: (l) => (l.horizonDays === 1 ? "Le moment doit être dans\nles 24 prochaines heures." : `Le moment doit être dans\nles ${l.horizonDays} jours à venir.`),
  meet_limit_proposals: (l) => `Tu as déjà ${plural(l.activeProposals, "proposition", "propositions")}\nà venir.`,
};

// Le code « meet_… » que le serveur a levé, ou null (panne de réseau, autre erreur).
const codeOf = (error) => {
  const message = error && typeof error.message === "string" ? error.message.trim() : "";
  return /^meet_[a-z_]+$/.test(message) ? message : null;
};

// Le texte à montrer pour un code du serveur (ou le message général).
// `context` : "proposing" (en proposant un verre) ou "request" (en répondant à une demande reçue) ; sans lui, le texte général.
export const meetErrorText = (code, context = null) => CONTEXT_TEXTS[context]?.[code] || TEXTS[code] || (LIMIT_TEXTS[code] ? LIMIT_TEXTS[code](meetLimits) : MEET_FAILED);

// Un seuil du serveur : un entier dans la plage permise, sinon la valeur de départ (un vieux serveur ne les donne pas).
const limitValue = (value, max, fallback) => (Number.isInteger(value) && value >= 1 && value <= max ? value : fallback);

// L'état de la personne : { opened, birthDate ("AAAA-MM-JJ" ou null), intents, available, limits, radiusKm, visible, hasPhoto, canAct }, ou { error }.
// `intents` : celles que la personne a choisies ; `available` : celles que la Gestion laisse choisir ou proposer chez elle (sans réponse du serveur : les trois).
function normalizeState(data) {
  const raw = data.limits && typeof data.limits === "object" ? data.limits : {};
  const limits = {
    activeProposals: limitValue(raw.active_proposals, 10, MEET_LIMITS_DEFAULT.activeProposals),
    requestsPerDay: limitValue(raw.requests_per_day, 30, MEET_LIMITS_DEFAULT.requestsPerDay),
    horizonDays: limitValue(raw.horizon_days, 30, MEET_LIMITS_DEFAULT.horizonDays),
  };
  meetLimits = limits;
  return {
    opened: data.opened === true,
    birthDate: typeof data.birth_date === "string" ? data.birth_date : null,
    birthLocked: data.birth_locked === true,
    intents: Array.isArray(data.intents) ? data.intents.filter((k) => MEET_INTENTS.some((i) => i.key === k)) : ["amical", "pro"],
    available: Array.isArray(data.intents_available) ? data.intents_available.filter((k) => MEET_INTENTS.some((i) => i.key === k)) : MEET_INTENTS.map((i) => i.key),
    limits,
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

// « Je suis partant » : une demande à l'auteur. Rend { status: "pending" } (ou "accepted" si elle l'était déjà), ou { error }.
export async function requestMeet(proposalId) {
  const { data, error } = await supabase.rpc("meet_request", { p_proposal_id: proposalId });
  if (error || !data || typeof data.status !== "string") {
    console.error("meet_request:", error);
    return { error: codeOf(error) || "failed" };
  }
  return { status: data.status };
}

// Retirer sa demande (en attente ou acceptée : l'auteur est prévenu d'un départ après acceptation). Rend { status: "withdrawn" } ou { error }.
export async function withdrawMeet(proposalId) {
  const { data, error } = await supabase.rpc("meet_withdraw_request", { p_proposal_id: proposalId });
  if (error || !data || typeof data.status !== "string") {
    console.error("meet_withdraw_request:", error);
    return { error: codeOf(error) || "failed" };
  }
  return { status: data.status };
}

// Le jour et l'heure de la fiche, en toutes lettres : « Samedi 9 janvier » et « 17:45 » (heure de Bruxelles).
export const meetDayLong = (startsAt) => formatDayLong(startsAt);
export const meetTime = (startsAt) => formatTime(startsAt);
// Ma demande, telle que la fiche la montre : « pending », « accepted », ou null (aucune, ou retirée).
export const meetActiveRequest = (proposal) => (proposal.myRequest === "pending" || proposal.myRequest === "accepted" ? proposal.myRequest : null);

// Proposer un verre : `meet_create_proposal`. `startsAt` : un instant (Date). Rend { id } ou { error }. Un Rencard n'a qu'une place quoi qu'on envoie.
export async function createMeetProposal({ venueId, startsAt, intent, noAlcohol, note, seats }) {
  const { data, error } = await supabase.rpc("meet_create_proposal", {
    p_venue_id: venueId,
    p_starts_at: startsAt.toISOString(),
    p_intent: intent,
    p_no_alcohol: noAlcohol === true,
    p_note: note && note.trim() ? note.trim() : null,
    p_seats: intent === "rencard" ? 1 : seats,
  });
  if (error || !data || !data.id) {
    console.error("meet_create_proposal:", error);
    return { error: codeOf(error) || "failed" };
  }
  return { id: data.id };
}

// ---------------------------------------------------------------------------------------------------------------------------------------------
// ---------------------------------------------------------------------------------------------------------------------------------------------
// Réglages (Paramètres → Fonctionnalités → BibaMeet) et date de naissance verrouillée.
// ---------------------------------------------------------------------------------------------------------------------------------------------
// Enregistre les intentions, la distance et la présence dans BibaMeet (`meet_save_settings`). Rend { state } ou { error }.
export async function saveMeetSettings(intents, radiusKm, visible) {
  const { data, error } = await supabase.rpc("meet_save_settings", { p_intents: intents, p_radius: radiusKm, p_visible: visible });
  if (error || !data) {
    console.error("meet_save_settings:", error);
    return { error: codeOf(error) || "failed" };
  }
  return { state: normalizeState(data) };
}

// La date de naissance est verrouillée depuis l'entrée dans BibaMeet (le serveur refuse de la changer : trigger sur profiles). Rend true / false ; en cas d'échec de lecture : false (le serveur refuserait de toute façon).
export async function loadMeetBirthLocked() {
  const { data, error } = await supabase.rpc("_meet_my_birth_locked");
  if (error) {
    console.error("_meet_my_birth_locked:", error);
    return false;
  }
  return data === true;
}
export const MEET_BIRTH_LOCKED = "Date de naissance verrouillée\ndepuis BibaMeet.\nÉcris à support@bibamus.app\npour la corriger.";

/* ---------------- La conversation de la rencontre (BibaPing, type « meet », 2027-01-02, voir docs/BIBAMEET.md) ----------------
   Créée par le serveur au premier partant accepté, titre « Verre à <lieu> ». Ouverte tant que la proposition est ouverte ou complète, non masquée, et jusqu'à 24 h après le rendez-vous ; ensuite en lecture seule. */
export const meetChatTitle = (venueName) => `Verre à ${venueName}`;
// Les deux textes qui parlent à la personne qui lit s'accordent à son genre (demande de Mehdi, 2027-01-02, 20 h 23, comme le tag de Story : « acceptée » seulement pour « female », le masculin sinon).
export const meetAcceptedText = (myGender) => (myGender === "female" ? "Tu es acceptée" : "Tu es accepté");
export const meetArrivedText = (myGender) => (myGender === "female" ? "Tu es arrivée" : "Tu es arrivé");
export const MEET_CHAT_CLOSED = "Conversation fermée.";
export const MEET_CHAT_CLOSED_TOAST = "Cette conversation\nest fermée.";

// La conversation est-elle encore ouverte ? Lue dans mes propositions et mes demandes (le serveur donne `chat_open` à chacune) : true ou false ; false aussi quand la proposition n'y est plus
// (ses 3 jours de présence sont passés, donc le rendez-vous date de plus de 24 h) ; null quand la lecture échoue (le serveur reste juge : un envoi refusé ferme la conversation).
export async function loadMeetChatOpen(conversationId) {
  const info = await loadMeetChatInfo(conversationId);
  return info ? info.open : null;
}
// Idem, avec la proposition de cette conversation (pour « Signaler », qui la vise) : { open, proposalId } ; `proposalId` est null quand la proposition n'est plus dans mes propositions ni mes demandes ; null quand la lecture échoue.
export async function loadMeetChatInfo(conversationId) {
  const [a, b] = await Promise.all([loadMyProposals(), loadMyRequests()]);
  if (a.error || b.error) return null;
  const mine = a.proposals.find((p) => p.conversationId === conversationId);
  if (mine) return { open: mine.chatOpen, proposalId: mine.id };
  const theirs = b.requests.find((q) => q.conversationId === conversationId);
  return theirs ? { open: theirs.chatOpen, proposalId: theirs.proposalId } : { open: false, proposalId: null };
}

/* ---------------- Alertes BibaMeet du centre de notifications (2027-01-02, voir docs/BIBAMEET.md) ----------------
   Le serveur écrit une ligne par alerte (`notifications_feed`, entity_type « meet_proposal ») : `entityId` = la proposition, `previewText` = le lieu,
   `postPreview` = JSON { s : début du verre, i : intention, w : les autres personnes (seulement pour `meet_trust`) }. */
export const MEET_NOTIFICATION_TYPES = ["meet_request", "meet_left", "meet_accepted", "meet_cancelled", "meet_reminder", "meet_arrived", "meet_trust", "meet_done", "meet_hidden", "meet_restored"];
// Celles dont le toucher ouvre « Mes propositions » sur la bonne carte : un Bibax de confiance (`meet_trust`, `meet_done`) n'est pas dans la rencontre, il n'a rien à y ouvrir.
export const MEET_NOTIFICATION_OPENABLE = MEET_NOTIFICATION_TYPES.filter((t) => t !== "meet_trust" && t !== "meet_done");
// Les alertes du jour J (une personne est arrivée, ton verre commence bientôt) ouvrent le jour J de la rencontre (2027-01-02), les autres « Mes propositions ».
export const MEET_NOTIFICATION_DAY = ["meet_arrived", "meet_reminder"];

// Le contenu d'une alerte : { startsAt (Date ou null), others (texte ou "") } ; jamais d'erreur si le JSON est illisible.
export function parseMeetNotificationInfo(postPreview) {
  try {
    const info = JSON.parse(postPreview);
    const startsAt = new Date(info.s);
    return { startsAt: Number.isNaN(startsAt.getTime()) ? null : startsAt, others: typeof info.w === "string" ? info.w.trim() : "" };
  } catch {
    return { startsAt: null, others: "" };
  }
}

// Mes propositions : ce que la personne a proposé (avec les demandes reçues) et ce à quoi elle a répondu « Je suis partant ».
// ---------------------------------------------------------------------------------------------------------------------------------------------
function normalizeRequest(r) {
  return {
    requestId: r.request_id,
    userId: r.user_id,
    firstName: r.first_name || "",
    avatarUrl: r.avatar_url || null,
    age: Number.isInteger(r.age) ? r.age : null,
    commonBibax: Number.isInteger(r.common_bibax) ? r.common_bibax : 0,
    status: r.status, // "pending" | "accepted"
    requestedAt: new Date(r.requested_at),
  };
}

function normalizeMine(p) {
  const venue = p.venue || {};
  const seats = Number.isInteger(p.seats) ? p.seats : 1;
  const requests = (Array.isArray(p.requests) ? p.requests : []).map(normalizeRequest);
  const taken = requests.filter((r) => r.status === "accepted").length;
  return {
    id: p.id,
    venueName: venue.name || "",
    venueCity: venue.city || null,
    startsAt: new Date(p.starts_at),
    intent: p.intent,
    noAlcohol: p.no_alcohol === true,
    note: p.note || null,
    seats,
    seatsLeft: Math.max(seats - taken, 0),
    status: p.status, // "open" | "full" | "cancelled"
    hidden: p.hidden === true,
    conversationId: p.conversation_id || null,
    chatOpen: p.chat_open === true,
    requests,
  };
}

function normalizeMyRequest(r) {
  const venue = r.venue || {};
  return {
    proposalId: r.proposal_id,
    requestStatus: r.request_status, // "pending" | "accepted"
    proposalStatus: r.proposal_status, // "open" | "full" | "cancelled"
    venueName: venue.name || "",
    venueCity: venue.city || null,
    startsAt: new Date(r.starts_at),
    intent: r.intent,
    noAlcohol: r.no_alcohol === true,
    note: r.note || null,
    authorId: r.author_id,
    firstName: r.first_name || "",
    avatarUrl: r.avatar_url || null,
    age: Number.isInteger(r.age) ? r.age : null,
    conversationId: r.conversation_id || null,
    chatOpen: r.chat_open === true,
  };
}

// Mes propositions (la plus proche dans le temps d'abord, avec leurs demandes en attente ou acceptées). Rend { proposals } ou { error }.
export async function loadMyProposals() {
  const { data, error } = await supabase.rpc("meet_my_proposals");
  if (error || !Array.isArray(data)) {
    console.error("meet_my_proposals:", error);
    return { error: codeOf(error) || "failed" };
  }
  return { proposals: data.map(normalizeMine) };
}

// Mes demandes : les propositions des autres auxquelles j'ai répondu « Je suis partant » (en attente ou acceptées). Rend { requests } ou { error }.
export async function loadMyRequests() {
  const { data, error } = await supabase.rpc("meet_my_requests");
  if (error || !Array.isArray(data)) {
    console.error("meet_my_requests:", error);
    return { error: codeOf(error) || "failed" };
  }
  return { requests: data.map(normalizeMyRequest) };
}

// Le nombre de demandes qui attendent une réponse : pour les propositions encore ouvertes, à venir et non masquées (le serveur refuse d'accepter les autres).
export function meetPendingCount(proposals, now = new Date()) {
  return (proposals || [])
    .filter((p) => p.status === "open" && !p.hidden && p.startsAt > now)
    .reduce((n, p) => n + p.requests.filter((r) => r.status === "pending").length, 0);
}

async function answerRpc(fn, args) {
  const { data, error } = await supabase.rpc(fn, args);
  if (error || !data || typeof data.status !== "string") {
    console.error(fn + ":", error);
    return { error: codeOf(error) || "failed" };
  }
  return { status: data.status };
}
// Accepter une demande (le serveur ouvre la conversation de la rencontre et prévient la personne). Rend { status: "accepted" } ou { error }.
export const acceptMeetRequest = (requestId) => answerRpc("meet_accept", { p_request_id: requestId });
// Refuser une demande (la personne n'est pas prévenue). Rend { status: "declined" } ou { error }.
export const declineMeetRequest = (requestId) => answerRpc("meet_decline", { p_request_id: requestId });
// Annuler sa proposition (les personnes acceptées sont prévenues). Rend { status: "cancelled" } ou { error }.
export const cancelMeetProposal = (proposalId) => answerRpc("meet_cancel_proposal", { p_proposal_id: proposalId });

// ============================================================
// Le jour J (décidé par Mehdi le 2027-01-02, voir docs/BIBAMEET.md) : lu avec `meet_day_state`, trois gestes (`meet_arrive`, `meet_warn_trusted`, `meet_done`),
// « Annuler » (les fonctions existantes) et « Signaler » (`meet_report`).
// ============================================================

// Le jour J s'ouvre de 24 heures avant le rendez-vous (« Prévenir un Bibax de confiance ») jusqu'à 10 jours après (« Tout s'est bien passé ») ; le serveur juge chaque geste.
export const meetDayOpen = (startsAt, now = new Date()) => now.getTime() >= startsAt.getTime() - 24 * 3600 * 1000 && now.getTime() <= startsAt.getTime() + 10 * 24 * 3600 * 1000;

const toDate = (value) => (value ? new Date(value) : null);

// L'état du jour J : { role ("author" | "partant"), startsAt, arrivedAt, doneAt, canArrive, canWarn, canDone, others: [{ userId, firstName, avatarUrl, arrivedAt }], trusted: [{ userId, firstName }] }, ou { error }.
export async function loadMeetDay(proposalId) {
  const { data, error } = await supabase.rpc("meet_day_state", { p_proposal_id: proposalId });
  if (error || !data || typeof data !== "object" || !data.starts_at) {
    console.error("meet_day_state:", error);
    return { error: codeOf(error) || "failed" };
  }
  return {
    day: {
      role: data.role === "author" ? "author" : "partant",
      startsAt: new Date(data.starts_at),
      arrivedAt: toDate(data.arrived_at),
      doneAt: toDate(data.done_at),
      canArrive: data.can_arrive === true,
      canWarn: data.can_warn === true,
      canDone: data.can_done === true,
      others: (Array.isArray(data.others) ? data.others : []).map((o) => ({ userId: o.user_id, firstName: o.first_name || "", avatarUrl: o.avatar_url || null, arrivedAt: toDate(o.arrived_at) })),
      trusted: (Array.isArray(data.trusted) ? data.trusted : []).map((t) => ({ userId: t.user_id, firstName: t.first_name || "" })),
    },
  };
}

// « Je suis arrivé » (les autres sont prévenus). Rend { arrivedAt } ou { error }.
export async function meetArrive(proposalId) {
  const { data, error } = await supabase.rpc("meet_arrive", { p_proposal_id: proposalId });
  if (error || !data || !data.arrived_at) {
    console.error("meet_arrive:", error);
    return { error: codeOf(error) || "failed" };
  }
  return { arrivedAt: new Date(data.arrived_at) };
}

// « Prévenir un Bibax de confiance » : le lieu, le moment et les prénoms des autres lui sont envoyés. Rend { status: "sent" | "already" } ou { error }.
export const meetWarnTrusted = (proposalId, bibaxUserId) => answerRpc("meet_warn_trusted", { p_proposal_id: proposalId, p_bibax_id: bibaxUserId });

// « Tout s'est bien passé » (les Bibax de confiance déjà prévenus le sont aussi). Rend { doneAt } ou { error }.
export async function meetDone(proposalId) {
  const { data, error } = await supabase.rpc("meet_done", { p_proposal_id: proposalId });
  if (error || !data || !data.done_at) {
    console.error("meet_done:", error);
    return { error: codeOf(error) || "failed" };
  }
  return { doneAt: new Date(data.done_at) };
}

// Signaler une personne de la rencontre (trois raisons, commentaire obligatoire de 500 signes au plus). Rend { ok: true }, { alreadyReported: true } ou { error }.
export const MEET_REPORT_REASONS = [
  { key: "inappropriate", label: "Contenu inapproprié" },
  { key: "unsafe", label: "Comportement inquiétant" },
  { key: "other", label: "Autre raison" },
];
export const MEET_REPORT_COMMENT_MAX = 500;
export async function reportMeet(proposalId, reason, comment, reportedUserId) {
  const { error } = await supabase.rpc("meet_report", { p_proposal_id: proposalId, p_reason: reason, p_comment: comment, p_reported_id: reportedUserId || null });
  if (error) {
    if (error.code === "23505") return { alreadyReported: true };
    console.error("meet_report:", error);
    return { error: codeOf(error) || "failed" };
  }
  return { ok: true };
}
