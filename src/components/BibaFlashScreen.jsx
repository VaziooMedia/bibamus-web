// ============================================================
// BibaFlash (Mehdi, 2026-12-23) : les anecdotes sur les produits, marques et producteurs, écrites dans la plateforme de gestion et envoyées en Push.
// Une carte par anecdote (la plus récente en haut) : ses catégories (une pastille chacune : Orval est un produit ET une marque), la date, le titre, l'image facultative, le texte en entier, et ses fiches liées
// (une ligne par fiche : rond + nom + une flèche ronde, sans texte ; trois au plus) quand il y en a.
// Le lien facultatif (`linkUrl`, https) : avec une image, toucher l'image ouvre la page dans le navigateur, et un petit rond ↗ dans son coin haut droit le dit ; sans image (ou si elle ne charge pas),
// le même petit rond ↗ se pose à droite du titre.
// L'écran lit 20 anecdotes, puis 20 de plus à chaque « Voir plus » (petit texte vert en bas de la liste, décidé par Mehdi le 2026-12-23).
// Des pastilles filtrent par catégorie (Tous, Produits, Marques, Producteurs), côté serveur : une anecdote à deux catégories se range sous chacune. Un petit point rouge marque une anecdote « nouvelle » : publiée depuis
// la dernière ouverture de l'écran, avec au moins une catégorie que la personne a choisie (Paramètres > Fonctionnalités > BibaFlash). Dès que la liste est lue, l'écran se déclare « vu » (`mark_flash_seen`) : le chiffre de la tuile de l'accueil retombe à zéro,
// mais les points de CETTE visite restent jusqu'à ce qu'on quitte l'écran.
// ============================================================
import React, { useState, useEffect, useRef } from "react";
import { COLORS } from "../constants.js";
import { NavIcon } from "./icons.jsx";
import { PageHeader, PageFooterNav, EntityAvatar } from "./ui.jsx";
import { CategoryChips } from "./CheckListParts.jsx";
import { FLASH_CATEGORIES, FLASH_CATEGORY_LABEL, loadFlashFeed, markFlashSeen, isFlashNew, formatFlashDate } from "../data/bibaFlash.js";

const CHIPS = [{ key: "all", label: "Tous" }, ...FLASH_CATEGORIES.map((c) => ({ key: c.key, label: c.plural }))];
const pillStyle = { background: COLORS.paperAlt, borderRadius: "999px", padding: "0.25em 0.7em", fontSize: "10.5px", fontWeight: 700, color: COLORS.ink, flexShrink: 0 };

const LINK_LABEL = "Ouvrir la page de l'anecdote";

// Le petit rond ↗ du lien : 26 px à bord vert fluo, comme la flèche des fiches liées ; sur une image, il est posé sur un fond sombre pour rester lisible.
function LinkBadge({ onImage }) {
  return (
    <span
      aria-hidden="true"
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        width: "26px",
        height: "26px",
        boxSizing: "border-box",
        borderRadius: "50%",
        border: `1.5px solid ${COLORS.amber}`,
        background: onImage ? "rgba(13, 27, 42, 0.72)" : "none",
        flexShrink: 0,
      }}
    >
      <NavIcon name="arrow-up-right" size={14} color={COLORS.amber} />
    </span>
  );
}

// L'image, qui ouvre le lien quand il y en a un. `onBroken` : l'image ne charge pas, la carte l'oublie (et le rond ↗ passe à côté du titre).
function FlashImage({ url, linkUrl, onBroken }) {
  const img = (
    <img
      data-flash-image
      src={url}
      alt=""
      loading="lazy"
      onError={onBroken}
      style={{ display: "block", width: "100%", height: "auto", maxHeight: "340px", objectFit: "contain", background: COLORS.paperAlt, borderRadius: "10px" }}
    />
  );
  if (!linkUrl) return <div style={{ margin: "0 0 12px" }}>{img}</div>;
  return (
    <a data-flash-link="image" href={linkUrl} target="_blank" rel="noopener noreferrer" aria-label={LINK_LABEL} style={{ display: "block", position: "relative", margin: "0 0 12px" }}>
      {img}
      <span style={{ position: "absolute", top: "8px", right: "8px", display: "flex" }}>
        <LinkBadge onImage />
      </span>
    </a>
  );
}

function FlashCard({ item, isNew, onOpenEntity }) {
  const [imageBroken, setImageBroken] = useState(false);
  const showImage = !!item.imageUrl && !imageBroken;
  const manyEntities = item.entities.length > 1;
  return (
    <article data-flash-card={item.id} style={{ background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "14px", padding: "14px", marginBottom: "12px" }}>
      <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: "6px 8px", marginBottom: "8px" }}>
        {item.categories.map((c) => (
          <span key={c} data-flash-category={c} style={pillStyle}>
            {FLASH_CATEGORY_LABEL[c] || c}
          </span>
        ))}
        <span style={{ fontSize: "11.5px", color: COLORS.inkSoft }}>{formatFlashDate(item.publishAt)}</span>
        {isNew && <span data-flash-new role="img" aria-label="Nouveau" style={{ marginLeft: "auto", width: "9px", height: "9px", borderRadius: "50%", background: COLORS.redFluo, flexShrink: 0 }} />}
      </div>
      <div style={{ display: "flex", alignItems: "flex-start", gap: "10px", margin: "0 0 10px" }}>
        <h2 style={{ flex: 1, minWidth: 0, fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "17px", lineHeight: 1.25, color: COLORS.ink, margin: 0, overflowWrap: "anywhere" }}>{item.title}</h2>
        {item.linkUrl && !showImage && (
          <a data-flash-link="title" href={item.linkUrl} target="_blank" rel="noopener noreferrer" aria-label={LINK_LABEL} style={{ display: "flex", flexShrink: 0 }}>
            <LinkBadge />
          </a>
        )}
      </div>
      {showImage && <FlashImage url={item.imageUrl} linkUrl={item.linkUrl} onBroken={() => setImageBroken(true)} />}
      <p style={{ whiteSpace: "pre-line", fontSize: "14px", lineHeight: 1.5, color: COLORS.ink, margin: 0, overflowWrap: "anywhere" }}>{item.body}</p>
      {item.entities.map((entity, n) => (
        <button
          key={entity.category}
          type="button"
          data-flash-entity={entity.category}
          onClick={() => onOpenEntity(entity.category, entity.id)}
          aria-label={manyEntities ? `Voir la fiche ${FLASH_CATEGORY_LABEL[entity.category].toLowerCase()} : ${entity.name}` : `Voir la fiche : ${entity.name}`}
          style={{ display: "flex", alignItems: "center", gap: "10px", width: "100%", background: "none", border: "none", borderTop: `1px solid ${COLORS.paperAlt}`, marginTop: n === 0 ? "14px" : "10px", padding: "10px 0 0", cursor: "pointer", textAlign: "left" }}
        >
          <EntityAvatar photoUrl={entity.photoUrl} size={30} fallbackIcon={entity.category === "product" ? "glass" : "bibamus-monogram"} />
          <span style={{ flex: 1, minWidth: 0 }}>
            <span style={{ display: "block", fontWeight: 700, fontSize: "13.5px", color: COLORS.ink, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{entity.name}</span>
            {manyEntities && <span style={{ display: "block", fontSize: "11px", color: COLORS.inkSoft }}>{FLASH_CATEGORY_LABEL[entity.category]}</span>}
          </span>
          <span aria-hidden="true" style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "26px", height: "26px", boxSizing: "border-box", borderRadius: "50%", border: `1.5px solid ${COLORS.amber}`, flexShrink: 0 }}>
            <NavIcon name="chevron-right" size={14} color={COLORS.amber} />
          </span>
        </button>
      ))}
    </article>
  );
}

// `seenAt` : la dernière ouverture connue (relevée UNE fois à l'arrivée) ; `categories` : les catégories choisies ; `onSeen(date ISO)` : l'écran vient d'être déclaré vu ;
// `onOpenEntity(catégorie, id)` : ouvre la fiche liée.
export function BibaFlashScreen({ seenAt, categories, onSeen, onBack, onOpenEntity }) {
  const [items, setItems] = useState(null);
  const [hasMore, setHasMore] = useState(false);
  const [moreState, setMoreState] = useState("idle"); // « idle », « loading » ou « failed » (la suite n'a pas pu être lue)
  const [failed, setFailed] = useState(false);
  const [filter, setFilter] = useState("all");
  const [attempt, setAttempt] = useState(0);
  const [seenBefore] = useState(seenAt);
  // Chaque lecture « depuis le début » (ouverture, changement de filtre, « Réessayer ») prend un numéro : la réponse d'une lecture dépassée est ignorée.
  const reading = useRef(0);
  const marked = useRef(false);
  const category = filter === "all" ? null : filter;

  useEffect(() => {
    const mine = ++reading.current;
    setFailed(false);
    setItems(null);
    setHasMore(false);
    setMoreState("idle");
    loadFlashFeed({ category }).then(async (result) => {
      if (mine !== reading.current) return;
      if (result.error) {
        setFailed(true);
        return;
      }
      setItems(result.items);
      setHasMore(result.hasMore);
      // « Vu » seulement une fois une liste lue (une seule fois par visite) : un échec de lecture ne doit pas effacer la pastille.
      if (!marked.current) {
        const done = await markFlashSeen();
        if (done.ok) {
          marked.current = true;
          onSeen(new Date().toISOString());
        }
      }
    });
    return () => {
      reading.current += 1;
    };
  }, [attempt, filter]);

  // « Voir plus » : les 20 suivantes, sans doublon (une anecdote publiée entre deux lectures décale la suite d'un cran). Un échec garde la liste et laisse réessayer.
  const loadMore = async () => {
    if (moreState === "loading" || !hasMore || items === null) return;
    const mine = reading.current;
    setMoreState("loading");
    const result = await loadFlashFeed({ category, offset: items.length });
    if (mine !== reading.current) return;
    if (result.error) {
      setMoreState("failed");
      return;
    }
    setItems((prev) => {
      const known = new Set(prev.map((i) => i.id));
      return [...prev, ...result.items.filter((i) => !known.has(i.id))];
    });
    setHasMore(result.hasMore);
    setMoreState("idle");
  };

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
      {!failed && items !== null && items.length === 0 && (
        <p data-flash-empty style={{ fontSize: "13px", color: COLORS.inkSoft, margin: 0 }}>{filter === "all" ? "Aucune anecdote pour le moment." : "Aucune anecdote dans cette catégorie."}</p>
      )}
      {(items || []).map((item) => (
        <FlashCard key={item.id} item={item} isNew={isFlashNew(item, seenBefore, categories)} onOpenEntity={onOpenEntity} />
      ))}
      {!failed && items !== null && hasMore && (
        <div style={{ textAlign: "center", margin: "4px 0 0" }}>
          {moreState === "failed" && <p data-flash-more-failed style={{ whiteSpace: "pre-line", fontSize: "12.5px", color: COLORS.inkSoft, margin: "0 0 4px" }}>{"Impossible de charger la suite.\nRéessaie dans un instant."}</p>}
          {moreState === "loading" ? (
            <span style={{ display: "inline-block", padding: "8px 12px", fontSize: "13px", color: COLORS.inkSoft, fontStyle: "italic" }}>Chargement...</span>
          ) : (
            <button type="button" data-flash-more onClick={loadMore} style={{ background: "none", border: "none", padding: "8px 12px", color: COLORS.amber, fontWeight: 700, fontSize: "13px", cursor: "pointer" }}>
              Voir plus
            </button>
          )}
        </div>
      )}

      <PageFooterNav onBack={onBack} />
    </div>
  );
}
