// ============================================================
// BibaFlash (Mehdi, 2026-12-23) : les anecdotes sur les produits, marques et producteurs, écrites dans la plateforme de gestion et envoyées en Push.
// Une carte par anecdote (la plus récente en haut) : catégorie, date, titre, image facultative, texte en entier, et la fiche liée (rond + nom + une flèche ronde, sans texte) quand il y en a une.
// Des pastilles filtrent par catégorie (Tous, Produits, Marques, Producteurs). Un petit point rouge marque une anecdote « nouvelle » : publiée depuis la dernière ouverture de l'écran, dans une
// catégorie que la personne a choisie (Paramètres > Fonctionnalités > BibaFlash). Dès que la liste est lue, l'écran se déclare « vu » (`mark_flash_seen`) : le chiffre de la tuile de l'accueil retombe à zéro,
// mais les points de CETTE visite restent jusqu'à ce qu'on quitte l'écran.
// ============================================================
import React, { useState, useEffect } from "react";
import { COLORS } from "../constants.js";
import { NavIcon } from "./icons.jsx";
import { PageHeader, PageFooterNav, EntityAvatar } from "./ui.jsx";
import { CategoryChips } from "./CheckListParts.jsx";
import { FLASH_CATEGORIES, FLASH_CATEGORY_LABEL, loadFlashFeed, markFlashSeen, isFlashNew, formatFlashDate } from "../data/bibaFlash.js";

const CHIPS = [{ key: "all", label: "Tous" }, ...FLASH_CATEGORIES.map((c) => ({ key: c.key, label: c.plural }))];
const pillStyle = { background: COLORS.paperAlt, borderRadius: "999px", padding: "0.25em 0.7em", fontSize: "10.5px", fontWeight: 700, color: COLORS.ink, flexShrink: 0 };

function FlashImage({ url }) {
  const [broken, setBroken] = useState(false);
  if (broken) return null;
  return (
    <img
      data-flash-image
      src={url}
      alt=""
      loading="lazy"
      onError={() => setBroken(true)}
      style={{ display: "block", width: "100%", height: "auto", maxHeight: "340px", objectFit: "contain", background: COLORS.paperAlt, borderRadius: "10px", margin: "0 0 12px" }}
    />
  );
}

function FlashCard({ item, isNew, onOpenEntity }) {
  return (
    <article data-flash-card={item.id} style={{ background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "14px", padding: "14px", marginBottom: "12px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "8px" }}>
        <span style={pillStyle}>{FLASH_CATEGORY_LABEL[item.category] || item.category}</span>
        <span style={{ fontSize: "11.5px", color: COLORS.inkSoft }}>{formatFlashDate(item.publishAt)}</span>
        {isNew && <span data-flash-new role="img" aria-label="Nouveau" style={{ marginLeft: "auto", width: "9px", height: "9px", borderRadius: "50%", background: COLORS.redFluo, flexShrink: 0 }} />}
      </div>
      <h2 style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "17px", lineHeight: 1.25, color: COLORS.ink, margin: "0 0 10px", overflowWrap: "anywhere" }}>{item.title}</h2>
      {item.imageUrl && <FlashImage url={item.imageUrl} />}
      <p style={{ whiteSpace: "pre-line", fontSize: "14px", lineHeight: 1.5, color: COLORS.ink, margin: 0, overflowWrap: "anywhere" }}>{item.body}</p>
      {item.entity && (
        <button
          type="button"
          data-flash-entity
          onClick={() => onOpenEntity(item.category, item.entity.id)}
          aria-label={`Voir la fiche : ${item.entity.name}`}
          style={{ display: "flex", alignItems: "center", gap: "10px", width: "100%", background: "none", border: "none", borderTop: `1px solid ${COLORS.paperAlt}`, marginTop: "14px", padding: "10px 0 0", cursor: "pointer", textAlign: "left" }}
        >
          <EntityAvatar photoUrl={item.entity.photoUrl} size={30} fallbackIcon={item.category === "product" ? "glass" : "bibamus-monogram"} />
          <span style={{ flex: 1, minWidth: 0, fontWeight: 700, fontSize: "13.5px", color: COLORS.ink, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{item.entity.name}</span>
          <span aria-hidden="true" style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "26px", height: "26px", boxSizing: "border-box", borderRadius: "50%", border: `1.5px solid ${COLORS.amber}`, flexShrink: 0 }}>
            <NavIcon name="chevron-right" size={14} color={COLORS.amber} />
          </span>
        </button>
      )}
    </article>
  );
}

// `seenAt` : la dernière ouverture connue (relevée UNE fois à l'arrivée) ; `categories` : les catégories choisies ; `onSeen(date ISO)` : l'écran vient d'être déclaré vu ;
// `onOpenEntity(catégorie, id)` : ouvre la fiche liée.
export function BibaFlashScreen({ seenAt, categories, onSeen, onBack, onOpenEntity }) {
  const [items, setItems] = useState(null);
  const [failed, setFailed] = useState(false);
  const [filter, setFilter] = useState("all");
  const [attempt, setAttempt] = useState(0);
  const [seenBefore] = useState(seenAt);

  useEffect(() => {
    let cancelled = false;
    setFailed(false);
    loadFlashFeed().then(async (result) => {
      if (cancelled) return;
      if (result.error) {
        setFailed(true);
        return;
      }
      setItems(result.items);
      // « Vu » seulement une fois la liste lue : un échec de lecture ne doit pas effacer la pastille. Même si on quitte l'écran avant la réponse, l'accueil doit apprendre que c'est vu.
      const marked = await markFlashSeen();
      if (marked.ok) onSeen(new Date().toISOString());
    });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const shown = (items || []).filter((i) => filter === "all" || i.category === filter);

  return (
    <div style={{ padding: "8px 20px 28px", display: "flex", flexDirection: "column", flex: 1 }}>
      <PageHeader onBack={onBack} />
      <div style={{ display: "flex", alignItems: "center", gap: "10px", margin: "4px 0 18px 0" }}>
        <span style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "46px", height: "46px", borderRadius: "50%", background: COLORS.paperAlt, flexShrink: 0 }}>
          <NavIcon name="flash" size={22} color={COLORS.amber} />
        </span>
        <h1 style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "26px", margin: 0 }}>
          <span style={{ color: COLORS.ink }}>Biba</span>
          <span style={{ color: COLORS.amber }}>Flash</span>
        </h1>
      </div>

      <CategoryChips chips={CHIPS} active={filter} onChange={setFilter} bottomLine />

      {failed && (
        <div data-flash-failed style={{ fontSize: "13px", color: COLORS.inkSoft }}>
          <p style={{ whiteSpace: "pre-line", margin: "0 0 10px" }}>{"Impossible de charger les anecdotes.\nRéessaie dans un instant."}</p>
          <button type="button" onClick={() => setAttempt((a) => a + 1)} style={{ background: "none", border: "none", padding: 0, color: COLORS.amber, fontWeight: 700, fontSize: "13px", cursor: "pointer" }}>
            Réessayer
          </button>
        </div>
      )}
      {!failed && items === null && <p style={{ fontSize: "13px", color: COLORS.inkSoft, fontStyle: "italic", margin: 0 }}>Chargement...</p>}
      {!failed && items !== null && shown.length === 0 && (
        <p data-flash-empty style={{ fontSize: "13px", color: COLORS.inkSoft, margin: 0 }}>{items.length === 0 ? "Aucune anecdote pour le moment." : "Aucune anecdote dans cette catégorie."}</p>
      )}
      {shown.map((item) => (
        <FlashCard key={item.id} item={item} isNew={isFlashNew(item, seenBefore, categories)} onOpenEntity={onOpenEntity} />
      ))}

      <PageFooterNav onBack={onBack} />
    </div>
  );
}
