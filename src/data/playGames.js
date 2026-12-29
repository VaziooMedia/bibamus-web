import { supabase } from "../supabaseClient.js";

/* ---------------- LISTE DES JEUX DE BIBAPLAY (Predict, The Coin Flip, The Lucky Spin, The Dice Roll, The Number Draw) ----------------
   Table `play_games` (voir docs/DATABASE.md, « Liste des jeux de BibaPlay ») : une ligne par jeu, réglée depuis la plateforme de gestion
   (Fonctionnalités → BibaPlay) pour tous les pays à la fois :
     - `status`     : "active" (cliquable), "soon" (grisé : assombri, badge « Soon », non cliquable) ou "hidden" (n'apparaît pas) ;
     - `sort_order` : la place du jeu dans la liste (1 = en haut) ;
     - `name`       : le nom du jeu à la place de celui d'origine (vide ou absent = celui d'origine, écrit dans BibaPlayHubScreen.jsx), sur la carte de la liste ;
     - `subtitle`   : le texte explicatif à la place de celui d'origine (vide ou absent = celui d'origine, écrit dans BibaPlayHubScreen.jsx) ;
     - `players_min` et `players_max` : le nombre de joueurs possible (pas encore utilisé par l'app : il sera construit plus tard).
   Tant que la lecture n'a pas répondu, ou si elle échoue (table absente, réseau), la liste garde le dernier état connu de cet appareil, sinon
   l'état d'origine ci-dessous (celui d'avant la table) : jamais de message d'erreur pour la personne. */

export const PLAY_GAME_KEYS = ["predict", "coin", "spin", "dice", "numbers"];

// Réglage d'origine (celui de la liste avant la table `play_games`) : tous les jeux actifs, dans cet ordre, aucun texte personnalisé.
export const PLAY_GAME_DEFAULTS = {
  status: { predict: "active", coin: "active", spin: "active", dice: "active", numbers: "active" },
  order: [...PLAY_GAME_KEYS],
  names: {},
  subtitles: {},
};

const STATUSES = ["active", "soon", "hidden"];
const NAME_MAX = 30;
const SUBTITLE_MAX = 60;
const CACHE_KEY = "bibamus.playGames.v1";

// Une valeur inconnue ou absente retombe sur le réglage d'origine du jeu. L'ordre suit `sort_order` (entier) ; à égalité, ou sans valeur, l'ordre d'origine.
function normalize(rows) {
  const status = { ...PLAY_GAME_DEFAULTS.status };
  const rank = {};
  const names = {};
  const subtitles = {};
  PLAY_GAME_KEYS.forEach((k, i) => {
    rank[k] = i + 1;
  });
  (Array.isArray(rows) ? rows : []).forEach((row) => {
    if (!row || !PLAY_GAME_KEYS.includes(row.game_key)) return;
    if (STATUSES.includes(row.status)) status[row.game_key] = row.status;
    if (Number.isInteger(row.sort_order) && row.sort_order > 0) rank[row.game_key] = row.sort_order;
    if (typeof row.name === "string") {
      const text = row.name.trim().slice(0, NAME_MAX);
      if (text) names[row.game_key] = text;
    }
    if (typeof row.subtitle === "string") {
      const text = row.subtitle.trim().slice(0, SUBTITLE_MAX);
      if (text) subtitles[row.game_key] = text;
    }
  });
  const order = [...PLAY_GAME_KEYS].sort((a, b) => rank[a] - rank[b] || PLAY_GAME_KEYS.indexOf(a) - PLAY_GAME_KEYS.indexOf(b));
  return { status, order, names, subtitles };
}

// Dernier réglage reçu sur cet appareil (confort par appareil : la liste s'affiche tout de suite dans le bon état au lieu de clignoter).
export function getCachedPlayGames() {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return normalize(Object.entries(parsed || {}).map(([game_key, v]) => ({ game_key, status: v && v.status, sort_order: v && v.order, name: v && v.name, subtitle: v && v.subtitle })));
  } catch {
    return null;
  }
}

// Réglage des jeux : { status: { predict: "active" | "soon" | "hidden", ... }, order: ["predict", ...], names: { predict: "…" }, subtitles: { predict: "…" } }.
// En cas d'échec : null (l'appelant garde ce qu'il affiche).
export async function loadPlayGames() {
  const { data, error } = await supabase.from("play_games").select("*");
  if (error) {
    console.error("loadPlayGames:", error);
    return null;
  }
  const games = normalize(data);
  try {
    const cache = {};
    (data || []).forEach((row) => {
      if (row && PLAY_GAME_KEYS.includes(row.game_key)) cache[row.game_key] = { status: row.status, order: row.sort_order, name: row.name, subtitle: row.subtitle };
    });
    localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
  } catch {
    /* stockage indisponible : sans importance */
  }
  return games;
}
