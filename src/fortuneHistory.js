// ============================================================
// The Fortune Wheel (BibaPlay) : l'historique des résultats. Chaque fois que la roue s'arrête, le texte de la tranche gagnante et l'heure sont ajoutés à la liste de la roulette
// (les plus récents d'abord) ; la liste est gardée sur l'appareil, séparément pour chaque roulette. Rien n'est envoyé nulle part.
// On garde le TEXTE de la tranche (pas son numéro) : si la roulette est modifiée dans la Gestion, l'historique garde ce qui est vraiment sorti.
// Si le stockage de l'appareil est bloqué, l'historique vit le temps de la séance, sans erreur.
// ============================================================

export const HISTORY_KEY = "bibamus.fortuneHistory.v1";
export const HISTORY_MAX = 30; // résultats gardés par roulette
export const HISTORY_MAX_WHEELS = 40; // roulettes gardées (les plus récemment jouées) : les roulettes supprimées dans la Gestion ne s'accumulent pas
const TEXT_MAX = 200;

let mem = {}; // copie de la séance : sert si le stockage est bloqué
let persisted = true; // faux dès qu'une écriture échoue : on se fie alors à la copie de la séance

// Remet en forme ce qui a été lu : seules les entrées valides restent, rien ne dépasse les limites.
function clean(all) {
  const out = {};
  if (!all || typeof all !== "object" || Array.isArray(all)) return out;
  for (const [id, list] of Object.entries(all)) {
    if (!Array.isArray(list)) continue;
    const ok = [];
    for (const e of list) {
      if (ok.length >= HISTORY_MAX) break;
      if (e && typeof e.text === "string" && e.text.trim() !== "" && typeof e.at === "number" && Number.isFinite(e.at)) ok.push({ text: e.text.slice(0, TEXT_MAX), at: e.at });
    }
    if (ok.length > 0) out[id] = ok;
  }
  return out;
}

function load() {
  if (!persisted) return clean(mem);
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (raw === null) return {};
    return clean(JSON.parse(raw));
  } catch {
    return clean(mem);
  }
}

function save(all) {
  mem = all;
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(all));
  } catch {
    persisted = false;
  }
}

// Les résultats d'une roulette, du plus récent au plus ancien.
export function getHistory(wheelId) {
  return load()[String(wheelId)] || [];
}

// Ajoute un résultat en tête de la liste de la roulette et rend la liste à jour. Un texte vide ou invalide est ignoré.
export function addResult(wheelId, text, at = Date.now()) {
  const id = String(wheelId);
  const all = load();
  if (typeof text !== "string" || text.trim() === "" || !Number.isFinite(at)) return all[id] || [];
  all[id] = [{ text: text.slice(0, TEXT_MAX), at }, ...(all[id] || [])].slice(0, HISTORY_MAX);
  const ids = Object.keys(all);
  if (ids.length > HISTORY_MAX_WHEELS) {
    ids.sort((a, b) => all[b][0].at - all[a][0].at); // les plus récemment jouées d'abord
    ids.slice(HISTORY_MAX_WHEELS).forEach((k) => delete all[k]);
  }
  save(all);
  return all[id] || [];
}

// Efface la liste d'une roulette.
export function clearHistory(wheelId) {
  const all = load();
  delete all[String(wheelId)];
  save(all);
  return [];
}

// L'heure d'un résultat : « 09:16 » le jour même, « 29/12 22:40 » un autre jour (heure du téléphone).
export function formatWhen(at, now = Date.now()) {
  const d = new Date(at);
  const n = new Date(now);
  if (!Number.isFinite(d.getTime()) || !Number.isFinite(n.getTime())) return "";
  const p = (x) => String(x).padStart(2, "0");
  const hm = `${p(d.getHours())}:${p(d.getMinutes())}`;
  const same = d.getFullYear() === n.getFullYear() && d.getMonth() === n.getMonth() && d.getDate() === n.getDate();
  return same ? hm : `${p(d.getDate())}/${p(d.getMonth() + 1)} ${hm}`;
}
