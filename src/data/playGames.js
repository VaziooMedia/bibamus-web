import { useState, useEffect } from "react";
import { supabase } from "../supabaseClient.js";

/* ---------------- LISTE DES JEUX DE BIBAPLAY (Predict, The Coin Flip, The Lucky Spin, The Dice Roll, The Number Draw, The Fortune Wheel, The Checkers Game, BibaNox, BarLife, GlowMap, Dart Fever, The Pool Game, The Pinball Game) ----------------
   Table `play_games` (voir docs/DATABASE.md, « Liste des jeux de BibaPlay ») : une ligne par jeu, réglée depuis la plateforme de gestion
   (Fonctionnalités → BibaPlay) pour tous les pays à la fois :
     - `status`     : "active" (cliquable), "soon" (grisé : assombri, badge « Soon », non cliquable) ou "hidden" (n'apparaît pas) ;
     - `sort_order` : la place du jeu dans la liste (1 = en haut) ;
     - `name`       : le nom du jeu à la place de celui d'origine (vide ou absent = celui d'origine, écrit dans BibaPlayHubScreen.jsx), sur la carte de la liste ;
     - `subtitle`   : le texte explicatif à la place de celui d'origine (vide ou absent = celui d'origine, écrit dans BibaPlayHubScreen.jsx) ;
     - `players_min` et `players_max` : le nombre de joueurs possible (pas encore utilisé par l'app : il sera construit plus tard) ;
     - `group_id`   : la catégorie du jeu (table `play_game_groups`, créée par le script SQL 11) = l'onglet de la liste où il se trouve ; vide = onglet « Autres ».
   Tant que la lecture n'a pas répondu, ou si elle échoue (table absente, réseau), la liste garde le dernier état connu de cet appareil, sinon
   l'état d'origine ci-dessous (celui d'avant la table) : jamais de message d'erreur pour la personne. */

export const PLAY_GAME_KEYS = ["predict", "coin", "spin", "dice", "numbers", "fortune", "checkers", "nox", "barLife", "quest", "darts", "pool", "pinball"];

// Les onglets de la liste des jeux (page d'accueil de BibaPlay ; demande de Mehdi, 2027-01-02, 01:46 : « on a déjà séparé les jeux Bibamus, les jeux de hasard, les jeux stylés jeu de dames »).
// Les catégories (= les onglets) et le rangement des jeux se règlent dans la Gestion (Fonctionnalités → BibaPlay, tables `play_game_groups` et `play_games.group_id`) ; l'ordre des jeux DANS un onglet
// est leur place (`sort_order`). Un onglet sans jeu visible (tous masqués) n'existe pas ; avec un seul onglet, la rangée n'est pas montrée. Un jeu sans catégorie va dans l'onglet « Autres ».
// Tant que le script SQL 11 n'a pas été lancé (table ou colonne absente), ou si la lecture des catégories échoue, l'app range les jeux comme ci-dessous (le rangement d'avant la table) ;
// ce rangement est aussi celui que le script SQL 11 met dans la table à sa première application. Un jeu qui n'est pas dans cette liste tombe dans le premier onglet (il ne disparaît jamais).
export const PLAY_GAME_GROUPS = [
  { key: "bibamus", label: "Bibamus", games: ["predict", "nox", "barLife", "quest"] },
  { key: "hasard", label: "Hasard", games: ["coin", "spin", "dice", "numbers", "fortune"] },
  { key: "classiques", label: "Classiques", games: ["checkers", "darts", "pool", "pinball"] },
];
// La clé de l'onglet « Autres » (les jeux sans catégorie) ; les autres clés sont les identifiants des catégories.
export const OTHERS_GROUP = "autres";
const GROUP_NAME_MAX = 30;
const FALLBACK_GROUPS = PLAY_GAME_GROUPS.map((g) => ({ key: g.key, label: g.label }));
const fallbackGroupOf = () =>
  Object.fromEntries(PLAY_GAME_KEYS.map((k) => [k, (PLAY_GAME_GROUPS.find((g) => g.games.includes(k)) || PLAY_GAME_GROUPS[0]).key]));

// Le nom d'origine de chaque jeu (celui qui s'affiche tant que la table ne dit rien d'autre) : sur la carte de la liste et en titre de l'écran du jeu.
export const PLAY_GAME_NAMES = { predict: "Predict", coin: "The Coin Flip", spin: "The Lucky Spin", dice: "The Dice Roll", numbers: "The Number Draw", fortune: "The Fortune Wheel", checkers: "The Checkers Game", nox: "BibaNox", barLife: "BarLife", quest: "GlowMap", darts: "Dart Fever", pool: "The Pool Game", pinball: "The Pinball Game" };

// Réglage d'origine (celui de la liste avant la table `play_games`) : les cinq premiers jeux actifs, dans cet ordre, aucun texte personnalisé. « The Fortune Wheel » est MASQUÉ tant que la table
// ne le dit pas actif (il a besoin de roulettes créées dans la Gestion : sans elles, il n'a rien à montrer). « The Checkers Game » est MASQUÉ lui aussi tant que la table ne le dit pas actif
// (Mehdi le rend actif depuis la Gestion quand il le décide). « BibaNox » et « BarLife » sont actifs d'origine (BarLife affiché officiellement le 2026-12-31, demande de Mehdi, 18:38).
export const PLAY_GAME_DEFAULTS = {
  status: { predict: "active", coin: "active", spin: "active", dice: "active", numbers: "active", fortune: "hidden", checkers: "hidden", nox: "active", barLife: "active", quest: "hidden", darts: "hidden", pool: "hidden", pinball: "hidden" }, // `quest`, `darts`, `pool` et `pinball` : masqués tant que la table ne les dit pas actifs (scripts 16, 20, 23 et 24)
  order: [...PLAY_GAME_KEYS],
  names: {},
  subtitles: {},
  groups: FALLBACK_GROUPS,
  groupOf: fallbackGroupOf(),
};

const STATUSES = ["active", "soon", "hidden"];
const NAME_MAX = 30;
const SUBTITLE_MAX = 60;
const CACHE_KEY = "bibamus.playGames.v1";
const GROUPS_CACHE_KEY = "bibamus.playGameGroups.v1";

// Dernière lecture réussie de cette session (en mémoire) : les écrans des jeux s'en servent pour leur titre sans relire la table à chaque ouverture.
let memory = null;
let memoryAt = 0;
const FRESH_MS = 60 * 1000;

// Une valeur inconnue ou absente retombe sur le réglage d'origine du jeu. L'ordre suit `sort_order` (entier) ; à égalité, ou sans valeur, l'ordre d'origine.
// Les onglets : { groups: [{ key, label }] (dans l'ordre), groupOf: { clé du jeu → clé de son onglet } }.
// Avec les catégories de la table (`groupRows` lues ET colonne `group_id` présente) : les catégories dans l'ordre de leurs places (puis par date de création, puis par nom), puis « Autres » ;
// sinon le rangement d'origine (PLAY_GAME_GROUPS).
function normalizeGroups(rows, groupRows) {
  const gameRows = Array.isArray(rows) ? rows.filter((r) => r && PLAY_GAME_KEYS.includes(r.game_key)) : [];
  if (!Array.isArray(groupRows) || !gameRows.some((r) => "group_id" in r)) return { groups: FALLBACK_GROUPS, groupOf: fallbackGroupOf() };
  const list = [];
  groupRows.forEach((row) => {
    if (!row || typeof row.id !== "string") return;
    const label = typeof row.name === "string" ? row.name.trim().slice(0, GROUP_NAME_MAX) : "";
    if (!label) return;
    const rank = Number.isInteger(row.sort_order) && row.sort_order > 0 ? row.sort_order : Number.MAX_SAFE_INTEGER;
    list.push({ key: row.id, label, rank, created: typeof row.created_at === "string" ? row.created_at : "" });
  });
  list.sort((a, b) => a.rank - b.rank || a.created.localeCompare(b.created) || a.label.localeCompare(b.label, "fr"));
  const known = new Set(list.map((g) => g.key));
  const groupOf = Object.fromEntries(PLAY_GAME_KEYS.map((k) => [k, OTHERS_GROUP]));
  gameRows.forEach((r) => {
    if (typeof r.group_id === "string" && known.has(r.group_id)) groupOf[r.game_key] = r.group_id;
  });
  return { groups: [...list.map(({ key, label }) => ({ key, label })), { key: OTHERS_GROUP, label: "Autres" }], groupOf };
}

function normalize(rows, groupRows) {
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
  return { status, order, names, subtitles, ...normalizeGroups(rows, groupRows) };
}

// Dernier réglage reçu sur cet appareil (confort par appareil : la liste s'affiche tout de suite dans le bon état au lieu de clignoter).
export function getCachedPlayGames() {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    let groupRows = null; // les catégories de cet appareil (absentes : le rangement d'origine)
    try {
      const g = JSON.parse(localStorage.getItem(GROUPS_CACHE_KEY));
      if (Array.isArray(g)) groupRows = g.map((x, i) => ({ id: x && x.id, name: x && x.name, sort_order: i + 1 }));
    } catch {
      /* rangement d'origine */
    }
    return normalize(
      Object.entries(parsed || {}).map(([game_key, v]) => {
        const row = { game_key, status: v && v.status, sort_order: v && v.order, name: v && v.name, subtitle: v && v.subtitle };
        if (v && "group" in v) row.group_id = v.group;
        return row;
      }),
      groupRows
    );
  } catch {
    return null;
  }
}

// Réglage des jeux : { status: { predict: "active" | "soon" | "hidden", ... }, order: ["predict", ...], names: { predict: "…" }, subtitles: { predict: "…" } }.
// En cas d'échec : null (l'appelant garde ce qu'il affiche).
export async function loadPlayGames() {
  const [gamesRead, groupsRead] = await Promise.all([supabase.from("play_games").select("*"), supabase.from("play_game_groups").select("*")]);
  const { data, error } = gamesRead;
  if (error) {
    console.error("loadPlayGames:", error);
    return null;
  }
  // Les catégories : si leur lecture échoue (script SQL 11 pas encore lancé, réseau), le rangement d'origine est utilisé.
  const groupRows = groupsRead && !groupsRead.error && Array.isArray(groupsRead.data) ? groupsRead.data : null;
  const games = normalize(data, groupRows);
  memory = games;
  memoryAt = Date.now();
  try {
    const cache = {};
    (data || []).forEach((row) => {
      if (row && PLAY_GAME_KEYS.includes(row.game_key)) {
        cache[row.game_key] = { status: row.status, order: row.sort_order, name: row.name, subtitle: row.subtitle };
        if ("group_id" in row) cache[row.game_key].group = row.group_id;
      }
    });
    localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
    if (groupRows) localStorage.setItem(GROUPS_CACHE_KEY, JSON.stringify(games.groups.filter((g) => g.key !== OTHERS_GROUP && games.groups !== FALLBACK_GROUPS).map((g) => ({ id: g.key, name: g.label }))));
    else localStorage.removeItem(GROUPS_CACHE_KEY);
  } catch {
    /* stockage indisponible : sans importance */
  }
  return games;
}

// Le réglage à utiliser tout de suite : la dernière lecture de cette session, sinon le dernier état connu de cet appareil, sinon l'état d'origine.
export function getPlayGamesNow() {
  return memory || getCachedPlayGames() || PLAY_GAME_DEFAULTS;
}

// Crochet des écrans : le réglage des jeux, déjà là à l'ouverture (mémoire, appareil ou origine), puis mis à jour par une lecture de la table. `maxAgeMs` : âge au-delà
// duquel on relit (par défaut une minute ; 0 = toujours relire, comme la liste des jeux à chacune de ses ouvertures). Un échec de lecture ne change rien.
export function usePlayGames(maxAgeMs = FRESH_MS) {
  const [games, setGames] = useState(getPlayGamesNow);
  useEffect(() => {
    if (memory && Date.now() - memoryAt < maxAgeMs) return undefined;
    let cancelled = false;
    loadPlayGames().then((result) => {
      if (!cancelled && result) setGames(result);
    });
    return () => {
      cancelled = true;
    };
  }, [maxAgeMs]);
  return games;
}

// Le nom d'un jeu tel qu'il doit s'écrire en titre de son écran : celui de la table, sinon le nom d'origine.
export function usePlayGameName(gameKey) {
  const games = usePlayGames();
  return games.names[gameKey] || PLAY_GAME_NAMES[gameKey];
}
