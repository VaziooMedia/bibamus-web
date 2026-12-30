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
   l'écran garde la dernière liste connue de cet appareil, sinon il n'a rien à montrer : jamais de message d'erreur technique pour la personne. */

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
    out.push({ id: row.id, title, slices, textScale, rank, created: typeof row.created_at === "string" ? row.created_at : "" });
  });
  out.sort((a, b) => a.rank - b.rank || a.created.localeCompare(b.created) || a.title.localeCompare(b.title, "fr"));
  return out.map(({ id, title, slices, textScale }) => ({ id, title, slices, textScale }));
}

// Dernière liste reçue sur cet appareil (confort par appareil : l'écran s'affiche tout de suite au lieu de clignoter).
export function getCachedPlayWheels() {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? normalizeWheels(parsed.map((w, i) => ({ ...w, text_scale: w.textScale, status: "active", sort_order: i + 1 }))) : null;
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

// Crochet de l'écran : { wheels, loaded }. `wheels` est déjà là à l'ouverture si on en a une (mémoire ou appareil), puis mis à jour par une lecture de la table
// (`maxAgeMs` : 0 = toujours relire). `loaded` est vrai dès qu'on a une liste, de la table ou de l'appareil ; tant qu'il est faux, l'écran n'affiche ni liste ni « aucune roulette ».
export function usePlayWheels(maxAgeMs = 0) {
  const [wheels, setWheels] = useState(getPlayWheelsNow);
  const [settled, setSettled] = useState(false); // la lecture a répondu (réussie ou non)
  useEffect(() => {
    if (memory && Date.now() - memoryAt < maxAgeMs) {
      setSettled(true);
      return undefined;
    }
    let cancelled = false;
    loadPlayWheels().then((result) => {
      if (cancelled) return;
      if (result) setWheels(result);
      setSettled(true);
    });
    return () => {
      cancelled = true;
    };
  }, [maxAgeMs]);
  return { wheels: wheels || [], loaded: wheels !== null || settled };
}
