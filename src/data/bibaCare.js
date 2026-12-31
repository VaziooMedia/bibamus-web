// ============================================================
// BibaCare (demandé par Mehdi le 2026-12-30) : la partie « santé et bien-être ». Tout est privé : huit tables fermées (`care_settings`, `care_free_days`, `care_smoke_days`, `care_caffeine_days`, `care_pauses`, `care_breaks`, `care_day_after`, `care_zero`),
// lues et écrites seulement par les fonctions ci-dessous (scripts `bibamus-sql-bibacare-1-base.sql`, `-2-cigarette.sql`, `-3-suspendre.sql`, `-4-lendemain.sql` `-5-bibazero.sql`, `-6-strict.sql` et `-7-cafeine.sql`). Rien n'est enregistré sans l'accord de la personne (`care_give_consent`).
// Une journée va de 6 h à 6 h, comme dans BibaSolo et Mon Historique : c'est le serveur qui donne le jour en cours (`today`).
// Les jours sont des textes « AAAA-MM-JJ ».
// ============================================================
import { supabase } from "../supabaseClient.js";
import { loadDrinksByIds } from "./sharedDirectories.js";

const LEGACY_KEY = "bibamus-alcohol-free-days"; // les jours cochés dans l'ancien bloc de Mes Statistiques, gardés sur ce seul appareil
const deviceTz = () => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Brussels";
  } catch {
    return "Europe/Brussels";
  }
};

// Prévient l'app qu'une pause a commencé, fini ou changé : BibaZERO suit (hooks/useCareZero.js).
export const CARE_CHANGED = "bibacare-changed";
const CHANGES_PAUSE = new Set(["care_start_pause", "care_close_pause", "care_suspend_pause", "care_resume_pause", "care_delete_all"]);

async function call(name, args) {
  const { data, error } = await supabase.rpc(name, args);
  if (!error) {
    if (CHANGES_PAUSE.has(name)) window.dispatchEvent(new Event(CARE_CHANGED));
    return { ok: true, data };
  }
  console.error(`${name}:`, error);
  return { error: "failed" };
}

// { today, consent, reminderOn, reminderTime, freeDays: Set, alcoholDays: Set, smokeDays: { jour: nombre de cigarettes, 0 = sans fumer },
//   caffeineDays: { jour: vrai = avec, faux = sans } (la réponse de la personne), caffeineDrunk: Set (les jours où une boisson avec caféine est encodée),
//   pauses: [{ id, kind, start, end, closed, strict, per_day, pack_cents, pack_size, breaks: [{ from, to }] }] }, ou null si la lecture échoue.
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
    smokeDays: data.smoke_days || {},
    caffeineDays: data.caffeine_days || {},
    caffeineDrunk: new Set(data.caffeine_drunk || []),
    pauses: data.pauses || [],
  };
}

export const setCareFreeDays = (days, free) => call("care_set_free_days", { p_days: days, p_free: free, p_tz: deviceTz() });
// `strict` : le défi « 0,0 % strict » (BibaZERO ne propose alors que du 0,0 %).
export const startCarePause = (endDay, strict = false) => call("care_start_pause", { p_kind: "alcohol", p_end_day: endDay, p_tz: deviceTz(), p_strict: strict });
// `plan` : { perDay, packCents, packSize }.
export const startTobaccoPause = (endDay, plan) => call("care_start_tobacco_pause", { p_end_day: endDay, p_per_day: plan.perDay, p_pack_cents: plan.packCents, p_pack_size: plan.packSize, p_tz: deviceTz() });
// `smoked` : 0 = sans fumer ; null = la journée n'est plus renseignée.
export const setCareSmokeDay = (day, smoked) => call("care_set_smoke_day", { p_day: day, p_smoked: smoked, p_tz: deviceTz() });
export const startCaffeinePause = (endDay) => call("care_start_caffeine_pause", { p_end_day: endDay, p_tz: deviceTz() });
// `had` : vrai = avec caféine, faux = sans ; null = la réponse est retirée (une boisson encodée dans l'app reprend alors la main).
export const setCareCaffeineDay = (day, had) => call("care_set_caffeine_day", { p_day: day, p_had: had, p_tz: deviceTz() });
export const closeCarePause = (id) => call("care_close_pause", { p_id: id, p_tz: deviceTz() });
// Mettre une pause en suspens, puis la reprendre (la fin est repoussée d'autant de jours).
export const suspendCarePause = (id) => call("care_suspend_pause", { p_id: id, p_tz: deviceTz() });
export const resumeCarePause = (id) => call("care_resume_pause", { p_id: id, p_tz: deviceTz() });
// Le Lendemain de sortie : { today, day, kcal, kcalMissing, water, mood, drinks: [{ key, name, variantCode, volumeCl, n, alcohol }] } (`drinks` vide : pas de sortie hier), ou null si la lecture échoue.
export async function loadDayAfter() {
  const { data } = await call("get_my_day_after", { p_tz: deviceTz() });
  if (!data) return null;
  const rows = data.drinks || [];
  const names = Object.fromEntries((rows.length > 0 ? await loadDrinksByIds(rows.map((r) => r.drink_id)) : []).map((d) => [d.id, d.name]));
  return {
    today: data.today,
    day: data.day,
    kcal: data.kcal,
    kcalMissing: data.kcal_missing || 0,
    water: data.water || 0,
    mood: data.mood ?? null,
    drinks: rows.map((r) => ({ key: `${r.drink_id}/${r.variant || ""}/${r.volume_cl ?? ""}`, name: names[r.drink_id] || "Boisson", variantCode: r.variant || null, volumeCl: r.volume_cl, n: r.n, alcohol: r.alcohol === true })),
  };
}
export const setDayAfter = (water, mood) => call("care_set_day_after", { p_water: water, p_mood: mood, p_tz: deviceTz() });
// BibaZERO automatique pendant une Pause alcool : { active, strict (« 0,0 % strict »), soloOff, rooms: { code du salon: "auto" ou "off" } }, ou null si la lecture échoue.
export async function loadCareZero() {
  const { data } = await call("get_my_care_zero", { p_tz: deviceTz() });
  return data ? { active: data.active === true, strict: data.strict === true, soloOff: data.solo_off === true, rooms: data.rooms || {} } : null;
}
export const setCareZero = (scope, state) => call("care_set_zero", { p_scope: scope, p_state: state, p_tz: deviceTz() });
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
export const careWeekday = (day) => new Intl.DateTimeFormat("fr-BE", { timeZone: "UTC", weekday: "long" }).format(toUtc(day));
export const formatCareDay = (day, withYear = false) => new Intl.DateTimeFormat("fr-BE", { timeZone: "UTC", day: "numeric", month: "long", ...(withYear ? { year: "numeric" } : null) }).format(toUtc(day));

// Un verre encodé l'emporte toujours sur une coche.
export const isFreeDay = (care, day) => care.freeDays.has(day) && !care.alcoholDays.has(day);

// Avec caféine (vrai), sans (faux) ou pas renseigné (undefined). La réponse de la personne l'emporte sur une boisson encodée : une fiche peut se tromper (déca, cola sans caféine).
export const caffeineOn = (care, day) => care.caffeineDays[day] ?? (care.caffeineDrunk.has(day) ? true : undefined);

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

// Une journée suspendue ne compte pas : ni dans les jours, ni dans les économies, ni pour le rappel. `to` vide = suspension en cours.
export const isSuspendedDay = (pause, day) => (pause.breaks || []).some((b) => day >= b.from && (!b.to || day <= b.to));

// La partie active de la pause qui contient ce jour ({ start, end }), pour la bande du calendrier ; null hors de la pause ou un jour suspendu.
export function activePart(pause, day) {
  if (day < pause.start || day > pause.end || isSuspendedDay(pause, day)) return null;
  let { start, end } = pause;
  (pause.breaks || []).forEach((b) => {
    if (b.to && b.to < day && addDays(b.to, 1) > start) start = addDays(b.to, 1);
    if (b.from > day && addDays(b.from, -1) < end) end = addDays(b.from, -1);
  });
  return { start, end };
}

// La pause affichée (`kind` : "alcohol" ou "tobacco") : celle qui n'est pas encore rangée, ou null.
// `suspendedFrom` : le premier jour de la suspension en cours, ou null ; `end` est alors la fin si on reprenait aujourd'hui.
// { id, start, end, total, dayNumber, finished, suspendedFrom, free, alcohol } et, pour la cigarette, { smoked, saved } (`free` : les jours sans fumer ; `saved` en euros).
export function openCarePause(care, kind = "alcohol") {
  const found = care.pauses.find((p) => p.kind === kind && !p.closed);
  if (!found) return null;
  const breaks = found.breaks || [];
  const suspendedFrom = breaks.find((b) => !b.to)?.from || null;
  const pause = { ...found, end: suspendedFrom && suspendedFrom < care.today ? addDays(found.end, daysBetween(suspendedFrom, care.today)) : found.end };
  const pastBreaks = breaks.reduce((sum, b) => sum + (b.to ? daysBetween(b.from, b.to) + 1 : 0), 0);
  const total = daysBetween(found.start, found.end) + 1 - pastBreaks;
  const lastActive = suspendedFrom && suspendedFrom <= care.today ? addDays(suspendedFrom, -1) : care.today;
  const within = (d) => d >= pause.start && d <= pause.end && !isSuspendedDay(pause, d);
  const base = {
    ...pause,
    total,
    suspendedFrom,
    finished: !suspendedFrom && care.today > pause.end,
    dayNumber: Math.min(total, Math.max(1, daysBetween(pause.start, lastActive) + 1 - pastBreaks)),
  };
  if (kind === "tobacco") {
    const counts = Object.keys(care.smokeDays).filter(within).map((d) => care.smokeDays[d]);
    const plan = { perDay: pause.per_day, packCents: pause.pack_cents, packSize: pause.pack_size };
    return {
      ...base,
      plan,
      free: counts.filter((n) => n === 0).length,
      smoked: counts.reduce((sum, n) => sum + n, 0),
      // Seules les journées renseignées comptent : ce qui n'a pas été fumé par rapport à d'habitude, au prix du paquet. Jamais en dessous de zéro.
      saved: Math.max(0, tobaccoValue(plan, counts.reduce((sum, n) => sum + (plan.perDay - n), 0))),
    };
  }
  if (kind === "caffeine") {
    const days = [...new Set([...Object.keys(care.caffeineDays), ...care.caffeineDrunk])].filter(within).map((d) => caffeineOn(care, d));
    return { ...base, free: days.filter((had) => had === false).length, had: days.filter((had) => had === true).length };
  }
  return {
    ...base,
    free: [...care.freeDays].filter((d) => within(d) && isFreeDay(care, d)).length,
    alcohol: [...care.alcoholDays].filter(within).length,
  };
}

// Le prix de `cigarettes` cigarettes, en euros.
export const tobaccoValue = (plan, cigarettes) => Math.round((cigarettes * plan.packCents) / plan.packSize) / 100;
