// ============================================================
// Barre d'onglets en pastilles — un seul aspect pour les fiches Produits et
// Lieux, les BibaClub et les BibaRoom (décision du 2026-10-30).
//
// Pastilles rondes de même largeur ; l'onglet actif est plein vert, les autres
// ont un simple contour. Un trait fin (même couleur que les autres séparateurs)
// court au-dessus et en dessous de la rangée.
//
// `tabs`  : [{ key, label, badge? }]
//   `label` : un texte (« Infos »), ou { prefix: "Biba", accent: "Pulse" } pour
//             un nom de marque en deux temps : l'accent est vert sur une pastille
//             inactive et prend la couleur du texte (sombre) sur la pastille
//             active, qui est déjà verte. Un `suffix` facultatif s'écrit après
//             l'accent, en couleur normale : { accent: "@", suffix: "Username" }.
//   `badge` : élément facultatif posé à cheval sur la bordure (pastille rouge
//             de messages non lus).
// `active` / `onChange(key)` : l'onglet choisi et le rappel au clic.
// `marginBottom` : espace sous la barre (16 px par défaut).
// `medium` : taille intermédiaire entre la normale et la fine (voir MEDIUM_PILL) — les trois onglets de Mon Profil.
// `tight` : pastilles plus serrées (écart de 5 px, 6 px sur les côtés), pour cinq onglets sur un petit téléphone (BarLife).
// `scroll` : la rangée défile sur le côté quand elle ne tient pas (BarLife, six onglets).
// STATS_PILL (exportée) : la taille des trois rangées de pastilles de l'onglet Biba360 de Mon Profil, entre la intermédiaire et la fine (22 px de haut).
// `fine`  : pastilles plus fines (contour de 1 px, texte de 11,5 px, moins de hauteur) — voir FINE_PILL, qu'une autre rangée de pastilles peut reprendre pour avoir
//           exactement la même taille (la page « DrinkChecks » : ses catégories et ses classements ; Mon Profil : ses trois onglets). Sans `fine`, l'aspect est celui de toute l'app.
// ============================================================
import React from "react";
import { COLORS } from "../constants.js";

// Taille des pastilles fines : contour, marges intérieures et taille du texte.
export const FINE_PILL = { borderWidth: "1px", padding: "2px 10px", fontSize: "11.5px" };
const NORMAL_PILL = { borderWidth: "2px", padding: "6px 12px", fontSize: "13px" };
// Taille intermédiaire entre la normale et la fine (Mon Profil : ses trois onglets, Mehdi 2026-11-17 : la taille fine était « un peu trop fine »).
export const MEDIUM_PILL = { borderWidth: "1.5px", padding: "4px 11px", fontSize: "12.5px" };
// Taille des pastilles de l'onglet Biba360 de Mon Profil (périodes, catégories, modes du suivi hebdo), un peu plus fine que la taille intermédiaire : 22 px de haut (Mehdi 2026-11-17).
export const STATS_PILL = { borderWidth: "1.5px", padding: "3px 10px", fontSize: "12px" };

// Pastilles de lieu (« Lieu > Favoris » : @Home, @Event, lieux favoris) du formulaire « Nouveau BibaRoom » et de l'écran des réglages d'un événement.
// Taille intermédiaire `MEDIUM_PILL` (la même que « Public » / « Mes Bibax »), couleurs et graisse 600 inchangées (Mehdi, 2026-11-19 : « affiner les pastilles Lieu / Favoris »).
// Un lieu favori porte son rond de profil (`EntityAvatar` de `VENUE_PILL_AVATAR` px) à gauche du nom — « mettre les ronds dans les pastilles, même si c'est petit ».
// @Home et @Event n'ont pas de fiche, donc pas de rond. Toutes les pastilles ont la même hauteur (`PILL_MIN_HEIGHT`), avec ou sans rond.
export const VENUE_PILL_AVATAR = 20;
const PILL_MIN_HEIGHT = "28px";
export const venuePillStyle = (selected, withAvatar = false) => ({
  background: selected ? COLORS.amber : COLORS.surface,
  color: selected ? COLORS.paper : COLORS.ink,
  border: `${MEDIUM_PILL.borderWidth} solid ${selected ? COLORS.amber : COLORS.paperAlt}`,
  borderRadius: "999px",
  padding: withAvatar ? "2px 11px 2px 3px" : MEDIUM_PILL.padding,
  fontSize: MEDIUM_PILL.fontSize,
  fontWeight: 600,
  cursor: "pointer",
  display: "inline-flex",
  alignItems: "center",
  gap: "6px",
  minHeight: PILL_MIN_HEIGHT,
  textAlign: "left",
});

export function PillTabs({ tabs, active, onChange, marginBottom = "16px", fine = false, medium = false, tight = false, scroll = false }) {
  const size = fine ? FINE_PILL : medium ? MEDIUM_PILL : NORMAL_PILL;
  return (
    <div style={{ marginBottom }}>
      <div style={{ height: "1px", background: COLORS.paperAlt, marginBottom: "10px" }} />
      <div style={{ display: "flex", gap: tight ? "5px" : "8px", ...(scroll ? { overflowX: "auto", scrollbarWidth: "none", margin: "0 -20px", padding: "0 20px" } : null) }}>
        {tabs.map((t) => {
          const isActive = active === t.key;
          const { label } = t;
          return (
            <button
              key={t.key}
              onClick={(e) => {
                if (scroll) e.currentTarget.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
                onChange(t.key);
              }}
              style={{
                position: "relative",
                flex: scroll ? "1 0 auto" : 1,
                background: isActive ? COLORS.amber : "none",
                color: isActive ? COLORS.paper : COLORS.ink,
                border: `${size.borderWidth} solid ${isActive ? COLORS.amber : COLORS.paperAlt}`,
                borderRadius: "999px",
                padding: tight ? `${size.padding.split(" ")[0]} 6px` : size.padding,
                fontSize: size.fontSize,
                fontWeight: 700,
                cursor: "pointer",
                whiteSpace: "nowrap",
              }}
            >
              {typeof label === "string" ? (
                label
              ) : (
                <>
                  {label.prefix}
                  <span style={{ color: isActive ? undefined : COLORS.amber }}>{label.accent}</span>
                  {label.suffix}
                </>
              )}
              {t.badge}
            </button>
          );
        })}
      </div>
      <div style={{ height: "1px", background: COLORS.paperAlt, marginTop: "10px" }} />
    </div>
  );
}

// Pastille rouge du nombre d'éléments non lus / à traiter, posée à cheval sur la bordure d'une pastille d'onglet (passée dans `badge` de `tabs`) :
// BibaPulse et BibaPing d'un salon, « Demandes » de Mes Bibax. Rien si le nombre est nul ; « 9+ » au-delà de 9. Rouge à texte blanc par défaut ; `background` et `color` pour une autre teinte (« Demandes » de Mes Bibax : rose fluo, texte noir).
export function TabBadge({ count, background = "#FF3B3B", color = "#fff" }) {
  if (!count) return null;
  return (
    <span
      style={{
        // À cheval sur la bordure du bouton, comme le badge "EN COURS" d'un BibaLive.
        position: "absolute",
        top: "-8px",
        right: "6px",
        minWidth: "17px",
        height: "17px",
        borderRadius: "999px",
        background,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "0 4px",
        boxSizing: "border-box",
        fontSize: "9.5px",
        fontWeight: 700,
        color,
        lineHeight: 1,
      }}
    >
      {count > 9 ? "9+" : count}
    </span>
  );
}

// Pastille d'une rangée de catégories qui défile sur le côté (carte d'une tournée de BibaRoom, carte d'un lieu dans BibaSolo) : contour vert de 2 px, pleine quand elle est
// choisie. `star` ajoute l'étoile des « Favoris ». Même style que les étiquettes de la recherche BibAtlas. Le nombre de produits n'est pas dans la pastille : il s'affiche
// entre la rangée et la liste.
export function CategoryPill({ label, star = false, active, onClick }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      style={{
        display: "flex",
        alignItems: "center",
        gap: "5px",
        background: active ? COLORS.amber : "none",
        border: `2px solid ${COLORS.amber}`,
        borderRadius: "999px",
        padding: "6px 12px",
        fontSize: "12.5px",
        fontWeight: 700,
        color: active ? COLORS.paper : COLORS.ink,
        cursor: "pointer",
        whiteSpace: "nowrap",
        flexShrink: 0,
      }}
    >
      {star && <span style={{ color: active ? COLORS.paper : COLORS.amber }}>★</span>}
      {label}
    </button>
  );
}
