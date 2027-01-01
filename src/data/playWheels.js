import { useState, useEffect } from "react";
import { supabase } from "../supabaseClient.js";
import { TEXT_SCALE_MIN, TEXT_SCALE_MAX } from "../fortuneWheel.js";

/* ---------------- LES ROULETTES DE « THE FORTUNE WHEEL » (BibaPlay) ----------------
   Table `play_wheels` (voir docs/DATABASE.md, « Les roulettes de The Fortune Wheel ») : une ligne par roulette, créée depuis la plateforme de gestion
   (Fonctionnalités → BibaPlay → Roulettes) pour tous les pays à la fois :
     - `title`      : le titre de la roulette, son thème (1 à 30 caractères) ;
     - `slices`     : les textes des tranches, dans l'ordre (de 2 à 24 textes, de 1 à 30 caractères) ;
     - `status`     : "active" (proposée dans l'app) ou "hidden" (n'apparaît pas) ;
     - `sort_order` : la place dans la liste des roulettes (1 = en haut) ;
     - `text_scale` : la taille du texte des tranches, en pourcentage de la taille calculée par le dessin (de 50 à 100 ; 100 par défaut), réglée dans la Gestion.
   L'app ne montre que les roulettes actives, valides, dans l'ordre des places. Tant que la lecture n'a pas répondu, ou si elle échoue (table absente, réseau),
   l'écran garde la dernière liste connue de cet appareil, sinon il n'a rien à montrer : jamais de message d'erreur technique pour la personne.

   LES THÈMES (SQL 7) : table `play_wheel_themes` (`id`, `name`, `sort_order`, ...), réglée dans la Gestion ; une roulette a au plus un thème (`theme_id`). L'app en fait des onglets-pastilles ;
   une roulette sans thème (ou dont le thème est introuvable) va dans l'onglet « Autres ». L'app lit le nom français (`name`) ; les traductions (`name_i18n`) sont gardées pour plus tard.

   LES ROULETTES PERSONNELLES (SQL 8) : table `user_play_wheels`, privée à son auteur (règles de sécurité : chaque compte ne voit que les siennes), 10 roulettes au plus par compte (la 11e est refusée par le serveur,
   message « user_wheels_limit »). Un titre (1 à 30 caractères) et de 2 à 24 tranches (1 à 30 caractères). Elles ne sont gardées que dans la mémoire de la séance (jamais sur l'appareil : un autre compte du même téléphone ne doit pas les voir). */

const CACHE_KEY = "bibamus.playWheels.v1";
const TITLE_MAX = 30;
const SLICE_MAX = 30;
const SLICES_MIN = 2;
const SLICES_MAX = 24;

// Dernière lecture réussie de cette session (en mémoire).
let memory = null;
let memoryAt = 0;
const FRESH_MS = 60 * 1000;

// Ne garde que les roulettes actives et valides, dans l'ordre : par place (entier positif), puis par date de création, puis par titre.
export function normalizeWheels(rows) {
  const out = [];
  (Array.isArray(rows) ? rows : []).forEach((row) => {
    if (!row || row.status !== "active" || typeof row.id !== "string") return;
    const title = typeof row.title === "string" ? row.title.trim().slice(0, TITLE_MAX) : "";
    if (!title || !Array.isArray(row.slices)) return;
    const slices = row.slices.map((s) => (typeof s === "string" ? s.trim().slice(0, SLICE_MAX) : ""));
    if (slices.length < SLICES_MIN || slices.length > SLICES_MAX || slices.some((s) => !s)) return;
    const rank = Number.isInteger(row.sort_order) && row.sort_order > 0 ? row.sort_order : Number.MAX_SAFE_INTEGER;
    // Colonne absente (pas encore créée) ou valeur invalide : 100, la taille calculée.
    const textScale = Number.isInteger(row.text_scale) && row.text_scale >= TEXT_SCALE_MIN && row.text_scale <= TEXT_SCALE_MAX ? row.text_scale : TEXT_SCALE_MAX;
    const themeId = typeof row.theme_id === "string" && row.theme_id ? row.theme_id : null; // colonne absente (SQL 7 pas encore lancé) ou vide : pas de thème
    out.push({ id: row.id, title, slices, textScale, themeId, rank, created: typeof row.created_at === "string" ? row.created_at : "" });
  });
  out.sort((a, b) => a.rank - b.rank || a.created.localeCompare(b.created) || a.title.localeCompare(b.title, "fr"));
  return out.map(({ id, title, slices, textScale, themeId }) => ({ id, title, slices, textScale, themeId }));
}

// Dernière liste reçue sur cet appareil (confort par appareil : l'écran s'affiche tout de suite au lieu de clignoter).
export function getCachedPlayWheels() {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? normalizeWheels(parsed.map((w, i) => ({ ...w, text_scale: w.textScale, theme_id: w.themeId, status: "active", sort_order: i + 1 }))) : null;
  } catch {
    return null;
  }
}

// Les roulettes à proposer : [{ id, title, slices, textScale }] ; en cas d'échec : null (l'appelant garde ce qu'il affiche).
export async function loadPlayWheels() {
  const { data, error } = await supabase.from("play_wheels").select("*");
  if (error) {
    console.error("loadPlayWheels:", error);
    return null;
  }
  const wheels = normalizeWheels(data);
  memory = wheels;
  memoryAt = Date.now();
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(wheels));
  } catch {
    /* stockage indisponible : sans importance */
  }
  return wheels;
}

export function getPlayWheelsNow() {
  return memory || getCachedPlayWheels();
}

/* ---------------- LES THÈMES (onglets-pastilles) ---------------- */

const THEMES_CACHE_KEY = "bibamus.playWheelThemes.v1";
const THEME_MAX = 30;
let themesMemory = null;

// Les thèmes valides, dans l'ordre des places : par place, puis par date de création, puis par nom.
export function normalizeThemes(rows) {
  const out = [];
  (Array.isArray(rows) ? rows : []).forEach((row) => {
    if (!row || typeof row.id !== "string") return;
    const name = typeof row.name === "string" ? row.name.trim().slice(0, THEME_MAX) : "";
    if (!name) return;
    const rank = Number.isInteger(row.sort_order) && row.sort_order > 0 ? row.sort_order : Number.MAX_SAFE_INTEGER;
    out.push({ id: row.id, name, rank, created: typeof row.created_at === "string" ? row.created_at : "" });
  });
  out.sort((a, b) => a.rank - b.rank || a.created.localeCompare(b.created) || a.name.localeCompare(b.name, "fr"));
  return out.map(({ id, name }) => ({ id, name }));
}

export function getCachedPlayWheelThemes() {
  try {
    const raw = localStorage.getItem(THEMES_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? normalizeThemes(parsed.map((t, i) => ({ ...t, sort_order: i + 1 }))) : null;
  } catch {
    return null;
  }
}

// Les thèmes : [{ id, name }] ; en cas d'échec (table absente, réseau) : null (l'appelant garde ce qu'il affiche).
export async function loadPlayWheelThemes() {
  const { data, error } = await supabase.from("play_wheel_themes").select("*");
  if (error) {
    console.error("loadPlayWheelThemes:", error);
    return null;
  }
  const themes = normalizeThemes(data);
  themesMemory = themes;
  try {
    localStorage.setItem(THEMES_CACHE_KEY, JSON.stringify(themes));
  } catch {
    /* stockage indisponible : sans importance */
  }
  return themes;
}

export function getPlayWheelThemesNow() {
  return themesMemory || getCachedPlayWheelThemes();
}

// Crochet de l'écran : { wheels, themes, loaded }. `wheels` et `themes` sont déjà là à l'ouverture si on en a (mémoire ou appareil), puis mis à jour par une lecture des tables
// (`maxAgeMs` : 0 = toujours relire). `loaded` est vrai dès qu'on a une liste de roulettes, de la table ou de l'appareil ; tant qu'il est faux, l'écran n'affiche ni liste ni « aucune roulette ».
// Les thèmes sont lus en même temps que les roulettes ; si leur lecture échoue, on garde ceux qu'on avait (ou aucun : toutes les roulettes vont alors dans « Autres »).
export function usePlayWheels(maxAgeMs = 0) {
  const [wheels, setWheels] = useState(getPlayWheelsNow);
  const [themes, setThemes] = useState(getPlayWheelThemesNow);
  const [settled, setSettled] = useState(false); // la lecture a répondu (réussie ou non)
  useEffect(() => {
    if (memory && Date.now() - memoryAt < maxAgeMs) {
      setSettled(true);
      return undefined;
    }
    let cancelled = false;
    Promise.all([loadPlayWheels(), loadPlayWheelThemes()]).then(([wheelsResult, themesResult]) => {
      if (cancelled) return;
      if (wheelsResult) setWheels(wheelsResult);
      if (themesResult) setThemes(themesResult);
      setSettled(true);
    });
    return () => {
      cancelled = true;
    };
  }, [maxAgeMs]);
  return { wheels: wheels || [], themes: themes || [], loaded: wheels !== null || settled };
}

/* ---------------- LES ROULETTES PERSONNELLES (SQL 8) ---------------- */

export const MY_WHEELS_LIMIT = 10; // roulettes par compte (le serveur refuse la 11e)
export const MY_WHEEL_TITLE_MAX = TITLE_MAX;
export const MY_WHEEL_SLICE_MAX = SLICE_MAX;
export const MY_WHEEL_SLICES_MIN = SLICES_MIN;
export const MY_WHEEL_SLICES_MAX = SLICES_MAX;

let myMemory = null; // { userId, wheels } : les roulettes personnelles lues pendant cette séance
let myUserId = null; // le compte connecté (lu au premier besoin, remis à zéro quand le compte change)

// Un autre compte (ou plus personne) : on oublie tout de suite les roulettes du précédent.
if (supabase && supabase.auth && typeof supabase.auth.onAuthStateChange === "function") {
  supabase.auth.onAuthStateChange((_event, session) => {
    const id = session && session.user ? session.user.id : null;
    if (id !== myUserId) {
      myUserId = id;
      myMemory = null;
    }
  });
}

async function currentUserId() {
  const { data } = await supabase.auth.getSession();
  const id = data && data.session && data.session.user ? data.session.user.id : null;
  if (id !== myUserId) {
    myUserId = id;
    if (myMemory && myMemory.userId !== id) myMemory = null;
  }
  return id;
}

// La taille du texte d'une roulette personnelle (colonne `text_scale`, SQL 10) : un entier de 50 à 100 ; absent, vide, hors limites ou pas un entier : 100 (comme les roulettes de la Gestion).
export const validTextScale = (value) => (Number.isInteger(value) && value >= TEXT_SCALE_MIN && value <= TEXT_SCALE_MAX ? value : TEXT_SCALE_MAX);

// Les roulettes personnelles lues : celles qui sont valides, dans l'ordre choisi par la personne (colonne `sort_order`, SQL 9 : elle les trie à la main) ;
// à défaut de numéro (colonne pas encore là), de la plus ancienne à la plus récente. L'ordre ne bouge pas quand on en modifie une ; une neuve prend la dernière place.
export function normalizeMyWheels(rows) {
  const out = [];
  (Array.isArray(rows) ? rows : []).forEach((row) => {
    if (!row || typeof row.id !== "string") return;
    const title = typeof row.title === "string" ? row.title.trim().slice(0, TITLE_MAX) : "";
    if (!title || !Array.isArray(row.slices)) return;
    const slices = row.slices.map((x) => (typeof x === "string" ? x.trim().slice(0, SLICE_MAX) : ""));
    if (slices.length < SLICES_MIN || slices.length > SLICES_MAX || slices.some((x) => !x)) return;
    out.push({ id: row.id, title, slices, textScale: validTextScale(row.text_scale), order: Number.isInteger(row.sort_order) && row.sort_order > 0 ? row.sort_order : null, created: typeof row.created_at === "string" ? row.created_at : "" });
  });
  out.sort((a, b) => (a.order !== null && b.order !== null && a.order !== b.order ? a.order - b.order : 0) || a.created.localeCompare(b.created) || a.id.localeCompare(b.id));
  return out.map(({ id, title, slices, textScale }) => ({ id, title, slices, textScale }));
}

// Ce que la personne a tapé (un titre, une liste de cases de tranches) : { ok, title, slices } avec les textes nettoyés (espaces retirés, cases vides écartées),
// ou { ok: false } s'il manque quelque chose (un titre, ou au moins 2 tranches) ou si quelque chose dépasse.
export function myWheelDraft(title, slices) {
  const t = typeof title === "string" ? title.trim() : "";
  const list = (Array.isArray(slices) ? slices : []).map((x) => (typeof x === "string" ? x.trim() : "")).filter((x) => x !== "");
  const ok = t.length >= 1 && t.length <= TITLE_MAX && list.length >= SLICES_MIN && list.length <= SLICES_MAX && list.every((x) => x.length <= SLICE_MAX);
  return { ok, title: t, slices: list };
}

export function getMyPlayWheelsNow() {
  return myMemory ? myMemory.wheels : null;
}

// Mes roulettes : [{ id, title, slices, textScale }] ; en cas d'échec (pas connecté, table absente, réseau) : null.
export async function loadMyPlayWheels() {
  const userId = await currentUserId();
  if (!userId) return null;
  const { data, error } = await supabase.from("user_play_wheels").select("*");
  if (error) {
    console.error("loadMyPlayWheels:", error);
    return null;
  }
  const wheels = normalizeMyWheels(data);
  myMemory = { userId, wheels };
  return wheels;
}

// Trier à la main : la roulette `fromId` prend la place de la roulette `toId` (elle passe devant si elle monte, derrière si elle descend). Un identifiant inconnu, ou le même : la liste telle quelle.
export function moveMyWheel(wheels, fromId, toId) {
  const from = wheels.findIndex((w) => w.id === fromId);
  const to = wheels.findIndex((w) => w.id === toId);
  if (from === -1 || to === -1 || from === to) return wheels;
  const next = [...wheels];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

function rememberMy(wheels) {
  if (myMemory) myMemory = { userId: myMemory.userId, wheels };
}

// Une roulette de plus : { wheel } (la roulette enregistrée) ou { error: "limit" | "failed" }.
export async function createMyPlayWheel(title, slices, textScale = TEXT_SCALE_MAX) {
  const draft = myWheelDraft(title, slices);
  if (!draft.ok) return { error: "failed" };
  const { data, error } = await supabase.from("user_play_wheels").insert({ title: draft.title, slices: draft.slices, text_scale: validTextScale(textScale) }).select("*").single();
  if (error) {
    console.error("createMyPlayWheel:", error);
    return { error: typeof error.message === "string" && error.message.includes("user_wheels_limit") ? "limit" : "failed" };
  }
  const [wheel] = normalizeMyWheels([data]);
  if (!wheel) return { error: "failed" };
  if (myMemory) rememberMy([...myMemory.wheels, wheel]); // la plus récente, donc en dernier
  return { wheel };
}

// Une roulette modifiée : { wheel } ou { error: "failed" }.
export async function updateMyPlayWheel(id, title, slices, textScale = TEXT_SCALE_MAX) {
  const draft = myWheelDraft(title, slices);
  if (!draft.ok) return { error: "failed" };
  const { data, error } = await supabase.from("user_play_wheels").update({ title: draft.title, slices: draft.slices, text_scale: validTextScale(textScale), updated_at: new Date().toISOString() }).eq("id", id).select("*").single();
  if (error) {
    console.error("updateMyPlayWheel:", error);
    return { error: "failed" };
  }
  const [wheel] = normalizeMyWheels([data]);
  if (!wheel) return { error: "failed" };
  if (myMemory) rememberMy(myMemory.wheels.map((w) => (w.id === id ? wheel : w)));
  return { wheel };
}

// L'ordre choisi, enregistré d'un seul coup (fonction `reorder_my_play_wheels`, SQL 9) : { ok: true } ou { error: "failed" }.
export async function reorderMyPlayWheels(ids) {
  if (!Array.isArray(ids) || ids.length === 0 || ids.length > MY_WHEELS_LIMIT) return { error: "failed" };
  const { error } = await supabase.rpc("reorder_my_play_wheels", { p_ids: ids });
  if (error) {
    console.error("reorderMyPlayWheels:", error);
    return { error: "failed" };
  }
  if (myMemory) {
    const byId = new Map(myMemory.wheels.map((w) => [w.id, w]));
    const ordered = ids.map((id) => byId.get(id)).filter(Boolean);
    const rest = myMemory.wheels.filter((w) => !ids.includes(w.id));
    rememberMy([...ordered, ...rest]);
  }
  return { ok: true };
}

// Une roulette supprimée : { ok: true } ou { error: "failed" }.
export async function deleteMyPlayWheel(id) {
  const { error } = await supabase.from("user_play_wheels").delete().eq("id", id);
  if (error) {
    console.error("deleteMyPlayWheel:", error);
    return { error: "failed" };
  }
  if (myMemory) rememberMy(myMemory.wheels.filter((w) => w.id !== id));
  return { ok: true };
}

// Crochet de l'écran : { wheels, loaded, set }. `wheels` est déjà là si cette séance les a lues, puis remis à jour par une lecture de la table ; `loaded` est faux tant qu'on ne sait pas
// (l'écran n'affiche alors ni liste ni invitation à créer). `set(liste)` change la liste affichée tout de suite après un ajout, une modification ou une suppression.
export function useMyPlayWheels() {
  const [wheels, setWheels] = useState(getMyPlayWheelsNow);
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    let cancelled = false;
    loadMyPlayWheels().then((result) => {
      if (cancelled) return;
      if (result) setWheels(result);
      setSettled(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);
  return { wheels: wheels || [], loaded: wheels !== null, settled, set: setWheels };
}
