// ============================================================
// BibaCare (demandé par Mehdi le 2026-12-30) : la partie « santé et bien-être ». Tout est privé : trois tables fermées (`care_settings`, `care_free_days`, `care_pauses`),
// lues et écrites seulement par les fonctions ci-dessous (script `bibamus-sql-bibacare-1-base.sql`). Rien n'est enregistré sans l'accord de la personne (`care_give_consent`).
// Une journée va de 6 h à 6 h, comme dans BibaSolo et Mon Historique : c'est le serveur qui donne le jour en cours (`today`).
// Les jours sont des textes « AAAA-MM-JJ ».
// ============================================================
import { supabase } from "../supabaseClient.js";

const LEGACY_KEY = "bibamus-alcohol-free-days"; // les jours cochés dans l'ancien bloc de Mes Statistiques, gardés sur ce seul appareil
const deviceTz = () => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Brussels";
  } catch {
    return "Europe/Brussels";
  }
};

async function call(name, args) {
  const { data, error } = await supabase.rpc(name, args);
  if (!error) return { ok: true, data };
  console.error(`${name}:`, error);
  return { error: "failed" };
}

// { today, consent, reminderOn, reminderTime, freeDays: Set, alcoholDays: Set, pauses: [{ id, kind, start, end, closed }] }, ou null si la lecture échoue.
export async function loadMyCare() {
  const { data } = await call("get_my_care", { p_tz: deviceTz() });
  if (!data) return null;
  return {
    today: data.today,
    consent: data.consent === true,
    reminderOn: data.reminder_on === true,
    reminderTime: data.reminder_time || "22:00",
    freeDays: new Set(data.free_days || []),
    alcoholDays: new Set(data.alcohol_days || []),
    pauses: data.pauses || [],
  };
}

export const setCareFreeDays = (days, free) => call("care_set_free_days", { p_days: days, p_free: free, p_tz: deviceTz() });
export const startCarePause = (endDay) => call("care_start_pause", { p_kind: "alcohol", p_end_day: endDay, p_tz: deviceTz() });
export const closeCarePause = (id) => call("care_close_pause", { p_id: id, p_tz: deviceTz() });
export const setCareReminder = (on, time) => call("set_care_reminder", { p_on: on === true, p_time: time, p_tz: deviceTz() });

// L'accord, puis la reprise des jours cochés dans l'ancien bloc de Mes Statistiques (effacés de l'appareil une fois dans le compte ; un échec les y laisse).
export async function giveCareConsent(today) {
  const result = await call("care_give_consent", { p_tz: deviceTz() });
  if (result.error) return result;
  try {
    const old = JSON.parse(localStorage.getItem(LEGACY_KEY) || "[]");
    const days = [...new Set(Array.isArray(old) ? old : [])].filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && d <= today).slice(-1500);
    const moved = days.length === 0 || (await setCareFreeDays(days, true)).ok;
    if (moved) localStorage.removeItem(LEGACY_KEY);
  } catch {
    /* stockage indisponible : sans importance */
  }
  return result;
}

export async function deleteMyCare() {
  const result = await call("care_delete_all", {});
  if (result.ok) {
    try {
      localStorage.removeItem(LEGACY_KEY);
    } catch {
      /* sans importance */
    }
  }
  return result;
}

/* ---------- Calculs sur les jours ---------- */
const toUtc = (day) => new Date(`${day}T12:00:00Z`);
export const addDays = (day, n) => {
  const d = toUtc(day);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
export const daysBetween = (a, b) => Math.round((toUtc(b) - toUtc(a)) / 86400000);
export const formatCareDay = (day, withYear = false) => new Intl.DateTimeFormat("fr-BE", { timeZone: "UTC", day: "numeric", month: "long", ...(withYear ? { year: "numeric" } : null) }).format(toUtc(day));

// Un verre encodé l'emporte toujours sur une coche.
export const isFreeDay = (care, day) => care.freeDays.has(day) && !care.alcoholDays.has(day);

// La série en cours (aujourd'hui compte s'il est coché, sinon on part d'hier) et la plus longue.
export function careStreaks(care) {
  let current = 0;
  let day = isFreeDay(care, care.today) ? care.today : addDays(care.today, -1);
  while (isFreeDay(care, day)) {
    current++;
    day = addDays(day, -1);
  }
  let best = 0;
  let run = 0;
  let previous = null;
  [...care.freeDays].filter((d) => isFreeDay(care, d)).sort().forEach((d) => {
    run = previous && addDays(previous, 1) === d ? run + 1 : 1;
    best = Math.max(best, run);
    previous = d;
  });
  return { current, best };
}

// La pause affichée : celle qui n'est pas encore rangée. { id, start, end, total, dayNumber, finished, free, alcohol } ou null.
export function openCarePause(care) {
  const pause = care.pauses.find((p) => p.kind === "alcohol" && !p.closed);
  if (!pause) return null;
  const total = daysBetween(pause.start, pause.end) + 1;
  const finished = care.today > pause.end;
  const within = (d) => d >= pause.start && d <= pause.end;
  return {
    ...pause,
    total,
    finished,
    dayNumber: Math.min(total, Math.max(1, daysBetween(pause.start, care.today) + 1)),
    free: [...care.freeDays].filter((d) => within(d) && isFreeDay(care, d)).length,
    alcohol: [...care.alcoholDays].filter(within).length,
  };
}
