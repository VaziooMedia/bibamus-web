// ============================================================
// BarLife, les matchs du Stade (idée des supporters : Mehdi, 2027-01-02 ; règles dans docs/JEU-DU-BAR.md). Calcul pur : aucune horloge lue ici.
//
// Deux matchs par semaine, les mêmes pour tout le monde : mercredi à 20 h et samedi à 18 h, heure de l'appareil. FC BibaCity reçoit un club inventé.
// Pendant MATCH_HOURS heures, le bar du Stade vend × PLAIN ; × READY si le match a été préparé (payé d'avance). Une victoire ajoute WIN_PCT %.
// Avec un vrai club choisi, ses matchs remplacent ceux-là : voir `setClub`.
// ============================================================
import { draw } from "./barTrouble.js";

const HOUR = 3600 * 1000;
export const MATCH_HOURS = 4;
export const PLAIN = 3;
export const READY = 6;
export const PREP_HOURS = 3; // le prix de la préparation, en heures de ventes
export const WIN_PCT = 25;
const DAYS = { 3: 20, 6: 18 }; // jour de la semaine : heure du match
export const HOME = { name: "FC BibaCity", short: "BIB", colors: ["#39FF66", "#08131F"] };
const RIVALS = [
  { name: "US du Lac", short: "LAC", colors: ["#5FB2E2", "#FFFFFF"] },
  { name: "RC des Fagnes", short: "FAG", colors: ["#8C5A2B", "#F2C94C"] },
  { name: "Étoile du Nord", short: "ETO", colors: ["#F2F2E8", "#B3262E"] },
  { name: "FC Tram 7", short: "TRA", colors: ["#F2C94C", "#10161F"] },
  { name: "Union des Pavés", short: "PAV", colors: ["#8792A6", "#5B2F6E"] },
  { name: "Club des Écluses", short: "ECL", colors: ["#1F4E8C", "#FF8A3D"] },
  { name: "SC Vieux Moulin", short: "MOU", colors: ["#B3262E", "#FFFFFF"] },
  { name: "AS des Brumes", short: "BRU", colors: ["#5B2F6E", "#F2F2E8"] },
];
const pad = (n) => String(n).padStart(2, "0");
const keyOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
// Le match de ce jour-là : { key, from, to, home, away, goals: [{ at, home }], score: [nous, eux], won }, ou null s'il n'y en a pas.
function matchOf(date) {
  const hour = DAYS[date.getDay()];
  if (hour === undefined) return null;
  const key = keyOf(date);
  const from = new Date(date.getFullYear(), date.getMonth(), date.getDate(), hour).getTime();
  const week = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / (7 * 86400000));
  const r = draw("match", key);
  // Une fois sur deux une victoire, sinon un nul ou une défaite.
  const few = Math.floor(draw("few", key) * 3);
  const gap = 1 + Math.floor(draw("gap", key) * 2);
  const score = r < 0.5 ? [few + gap, few] : r < 0.75 ? [few, few] : [few, few + gap];
  const goals = [...Array(score[0]).fill(true), ...Array(score[1]).fill(false)].map((home, i) => ({ home, at: from + Math.round((0.05 + 0.9 * draw(`goal${i}`, key)) * MATCH_HOURS * HOUR) }));
  return { key, from, to: from + MATCH_HOURS * HOUR, home: HOME, away: RIVALS[(week * 2 + (date.getDay() === 6 ? 1 : 0)) % RIVALS.length], goals, score, won: score[0] > score[1] };
}
// Mon vrai club (données de Predict, src/data/football.js) : ses matchs prennent la place de ceux de FC BibaCity, un au plus par moitié de semaine, donc toujours deux matchs par semaine.
// `setClub({ name, since }, [{ at, home, away, score, done }])` ou `setClub(null)` ; sans liste (pas encore lue), aucun match : on n'encaisse pas un match inventé à la place du vrai. Seul état gardé ici : tout l'écran lit les mêmes matchs. Un match commencé avant `since` ne compte pas : on ne choisit pas un club après sa victoire.
let club = null;
export const setClub = (c, list = null) => {
  club = c ? { ...c, list: list && list.filter((m) => m.at > c.since && (m.home === c.name || m.away === c.name)) } : null;
};
const sideOf = (name) => ({ name, short: name.replace(/[^\p{L}]/gu, "").slice(0, 3).toUpperCase(), real: true });
// Le match de la place de mercredi (lundi 6 h au vendredi midi) ou de samedi (vendredi midi au lundi 6 h) : le vrai s'il y en a un, sinon l'inventé.
function slotOf(date) {
  const base = matchOf(date);
  if (!base || !club) return base;
  if (!club.list) return null;
  const day = (n, h) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + n, h).getTime();
  const [a, b] = date.getDay() === 3 ? [day(-2, 6), day(2, 12)] : [day(-1, 12), day(2, 6)];
  const m = club.list.find((x) => x.at >= a && x.at < b);
  if (!m) return base.from > club.since ? base : null;
  return { key: base.key, from: m.at, to: m.at + MATCH_HOURS * HOUR, home: sideOf(m.home), away: sideOf(m.away), score: m.done ? m.score : null, live: m.score, won: !!m.done && (m.home === club.name ? m.score[0] > m.score[1] : m.score[1] > m.score[0]) };
}
const shifted = (now, days) => {
  const d = new Date(now);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + days, 12);
};
const slots = (now, a, b) => Array.from({ length: b - a + 1 }, (_, i) => slotOf(shifted(now, a + i))).filter(Boolean).sort((x, y) => x.from - y.from);
export const nextMatch = (now) => slots(now, -3, 11).find((m) => m.from > now) || null;
export const liveMatch = (now) => slots(now, -4, 4).find((m) => m.from <= now && now < m.to) || null;
// Les matchs finis depuis `since`, du plus ancien au plus récent (les 4 derniers au plus). Un vrai match attend son résultat, un jour au plus : ensuite il compte sans victoire.
export const endedMatches = (since, now) => slots(now, -16, 3).filter((m) => m.to <= now && m.from >= since && (m.score || now > m.to + 24 * HOUR)).slice(-4);
// Le score à cet instant ; null si un vrai match n'en a pas encore.
export const scoreAt = (m, now) => (m.goals ? m.goals.filter((g) => g.at <= now).reduce((s, g) => (g.home ? [s[0] + 1, s[1]] : [s[0], s[1] + 1]), [0, 0]) : m.score || m.live || null);

// Pour un bar du Stade : `b.prep` = les matchs préparés, `b.match` = le dernier match encaissé (leurs dates).
export const isReady = (b, m) => b.prep.includes(m.key);
export const factorOf = (b, m) => (isReady(b, m) ? READY : PLAIN);
export const matchGain = (b, m, sales) => Math.round(sales * (factorOf(b, m) - 1) * MATCH_HOURS * (m.won ? 1 + WIN_PCT / 100 : 1));
export const prepPrice = (sales) => Math.max(1, Math.round(sales * PREP_HOURS));
// Le plus ancien match fini et pas encore encaissé, pour un bar déjà ouvert au coup d'envoi.
export const readClub = (raw, now) => (raw && typeof raw.name === "string" && raw.name.trim() && Number.isFinite(raw.since) ? { name: raw.name.slice(0, 60), since: Math.min(raw.since, now) } : null);
export const matchToCollect = (b, now) => (b.district === "stadium" ? endedMatches(b.opened, now).find((m) => m.key > b.match) || null : null);
const isDay = (t) => typeof t === "string" && /^\d{4}-\d\d-\d\d$/.test(t);
export const readMatch = (raw) => ({ prep: (Array.isArray(raw.prep) ? raw.prep : []).filter(isDay).slice(-6), match: isDay(raw.match) ? raw.match : "" });
