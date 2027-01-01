// ============================================================
// Composants d'interface partagés — copiés tels quels depuis
// le prototype Claude (boutons, cartes, barre d'accès rapide...).
// ============================================================
import React, { useState, useEffect, useLayoutEffect, useRef } from "react";
import { COLORS } from "../constants.js";
import { NavIcon, TokenPinkIcon, TokenCyanIcon, CountryFlagImg } from "./icons.jsx";
import { NavigationContext, ProfileNavContext } from "../contexts.js";
import { formatMoney, salonSpecialPlace, formatCount, mutualLabel } from "../utils.js";
import homeSalonIconUrl from "../assets/brand/home-icon.svg";
import eventSalonIconUrl from "../assets/brand/event-icon.svg";
import bibaPingIconUrl from "../assets/brand/bibaping.svg";
import bibaPingActiveIconUrl from "../assets/brand/bibaping-active.svg";
import { loadMyUnreadMessageCount, subscribeToMyMessages, onConversationRead } from "../data/messaging.js";

export function useInfiniteScroll(items, pageSize, resetKey) {
  const [visibleCount, setVisibleCount] = useState(pageSize);
  const sentinelRef = React.useRef(null);

  React.useEffect(() => {
    setVisibleCount(pageSize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetKey]);

  React.useEffect(() => {
    const node = sentinelRef.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          setVisibleCount((c) => c + pageSize);
        }
      },
      { rootMargin: "600px" }
    );
    observer.observe(node);
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sentinelRef.current, items.length]);

  return { visibleItems: items.slice(0, visibleCount), hasMore: visibleCount < items.length, sentinelRef };
}

// L'appli défile dans un conteneur interne (voir App.jsx), pas dans la page elle-même : on cherche donc
// le plus proche ancêtre qui défile, et à défaut la page.
function findScrollParent(node) {
  for (let el = node ? node.parentElement : null; el && el !== document.body; el = el.parentElement) {
    const overflowY = getComputedStyle(el).overflowY;
    if (overflowY === "auto" || overflowY === "scroll") return el;
  }
  return null;
}

// `hideNearBottom` (vrai par défaut) cache le bouton quand on arrive tout en bas de la page ; Mon Historique le laisse affiché (`false`) : on y arrive précisément
// en bas, après avoir défilé loin dans le temps, et c'est là qu'il sert.
export function ScrollToTopButton({ hideNearBottom = true }) {
  const [visible, setVisible] = useState(false);
  const anchorRef = React.useRef(null);
  const scrollerRef = React.useRef(null);

  React.useEffect(() => {
    const scroller = findScrollParent(anchorRef.current);
    scrollerRef.current = scroller;
    const target = scroller || window;
    const handler = () => {
      const top = scroller ? scroller.scrollTop : window.scrollY;
      const viewport = scroller ? scroller.clientHeight : window.innerHeight;
      const total = scroller ? scroller.scrollHeight : document.body.scrollHeight;
      const nearBottom = viewport + top >= total - 140;
      setVisible(top > 400 && !(hideNearBottom && nearBottom));
    };
    target.addEventListener("scroll", handler);
    window.addEventListener("resize", handler);
    handler();
    return () => {
      target.removeEventListener("scroll", handler);
      window.removeEventListener("resize", handler);
    };
  }, [hideNearBottom]);

  return (
    <>
      <span ref={anchorRef} aria-hidden="true" style={{ display: "none" }} />
      {visible && (
        <button
          onClick={() => (scrollerRef.current || window).scrollTo({ top: 0, behavior: "smooth" })}
          style={{
            position: "fixed",
            right: "16px",
            bottom: "calc(76px + env(safe-area-inset-bottom, 0px))",
            width: "44px",
            height: "44px",
            borderRadius: "50%",
            background: COLORS.surfaceAlt,
            border: `2px solid ${COLORS.amber}`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer",
            boxShadow: "0 4px 10px rgba(0,0,0,0.35)",
            zIndex: 90,
          }}
          title="Remonter en haut"
          aria-label="Remonter en haut"
        >
          <span style={{ display: "inline-flex", transform: "rotate(90deg)" }}>
            <NavIcon name="back-triangle" size={16} color={COLORS.amber} />
          </span>
        </button>
      )}
    </>
  );
}

// Titre de sous-section (ex. « Lieu », « Participants », « Choix du mode » de Nouvelle session et des réglages d'une session) :
// un triangle vert fluo (celui de la flèche de retour, tourné vers la droite, 14 px) puis le titre en majuscules blanches (11,5 px, gras),
// sur une bande vert fluo discrète (la couleur de l'app à 14 %, coins de 6 px) qui occupe toute la largeur. Même style que les titres
// de l'écran de The Checkers Game (décidé par Mehdi le 2026-12-31 : « 1 - Oui »). Les titres de FeatureTitle.jsx et les BlockTitle ci-dessous ne changent pas.
export function SectionTitle({ children }) {
  return (
    <div data-section-title="" style={{ display: "flex", alignItems: "center", gap: "6px", marginBottom: "8px", boxSizing: "border-box", padding: "4px 10px 4px 6px", borderRadius: "6px", background: "rgba(57, 255, 102, 0.14)", fontSize: "11.5px", fontWeight: 700, color: COLORS.ink, letterSpacing: "0.04em", textTransform: "uppercase" }}>
      <span aria-hidden="true" data-section-title-triangle="" style={{ display: "flex", flexShrink: 0, transform: "scaleX(-1)" }}>
        <NavIcon name="back-triangle" size={14} color={COLORS.amber} />
      </span>
      {children}
    </div>
  );
}

// Titre d'un bloc de l'onglet Biba360 d'une fiche produit (« Notes », « Checks », « Où ce produit est le plus consommé ? »…) :
// en blanc cassé et en gras, aligné à gauche, précédé d'une petite barre verticale vert fluo (3 × 14 px, 8 px avant le texte), et séparé
// du contenu par un trait gris fin (le même que celui qui sépare les lignes des listes ; 10 px d'air de chaque côté).
// Si le titre passe sur deux lignes (écran très étroit), la barre reste sur la première.
// `style` : ce qui est propre à un bloc (marges, trait au-dessus).
export function BlockTitle({ children, style }) {
  return (
    <div data-block-title="" style={{ display: "flex", alignItems: "flex-start", gap: "8px", fontSize: "12.5px", fontWeight: 700, color: COLORS.ink, paddingBottom: "10px", marginBottom: "10px", borderBottom: `1px solid ${COLORS.paperAlt}`, ...style }}>
      <span aria-hidden="true" style={{ width: "3px", height: "14px", borderRadius: "2px", background: COLORS.amber, flexShrink: 0 }} />
      {children}
    </div>
  );
}

// Bouton rond « > » discret : un petit chevron vert fluo dans un fin cercle de 14 px, pour qu'on voie quand même que c'est un
// bouton qui ouvre la fiche d'un lieu ou le profil d'un Bibax. Il se pose juste à côté du nom (8 px après lui), jamais en bout de
// ligne après le chiffre, et se centre sur la PREMIÈRE ligne du nom quand celui-ci tient sur deux lignes (Bibax avec surnom,
// nom de lieu long) : le conteneur de la flèche s'aligne en haut de la rangée (`alignSelf`) et contient une ligne de texte
// invisible, de même police que le nom, qui lui donne la hauteur d'une ligne de nom. La zone de toucher déborde du cercle
// d'environ 10 px tout autour (32 px au total, comme avant que le cercle ne rapetisse), sans rien changer à la mise en page.
export function GoButton({ label, onClick }) {
  return (
    <span style={{ display: "flex", alignItems: "center", alignSelf: "flex-start", flexShrink: 0, fontSize: "14px" }}>
      <span aria-hidden="true" style={{ width: 0, overflow: "hidden" }}>{"\u200b"}</span>
      <button
        aria-label={label}
        onClick={onClick}
        style={{ position: "relative", flexShrink: 0, width: "14px", height: "14px", boxSizing: "border-box", borderRadius: "50%", background: "none", border: `1px solid ${COLORS.amber}`, padding: 0, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}
      >
        <span aria-hidden="true" style={{ position: "absolute", top: "-10px", right: "-10px", bottom: "-10px", left: "-10px" }} />
        <NavIcon name="chevron-right" size={8} color={COLORS.amber} />
      </button>
    </span>
  );
}

// Affichage standard du nom d'un Bibax — prénom + nom obligatoires, surnom éventuel en plus
// petit à côté. Utilisé partout où un Bibax est listé (relations, demandes, suggestions),
// pour ne jamais se retrouver avec un simple prénom qui ne permet pas de reconnaître qui est
// qui.
export function BibaxName({ name, lastName, nickname, city, locality, country, style }) {
  const fullName = [name, lastName].filter(Boolean).join(" ") || "Bibax";
  const location = city ? (locality ? `${city} (${locality})` : city) : null;
  return (
    <span style={{ display: "inline-flex", flexDirection: "column", minWidth: 0, ...style }}>
      <span style={{ fontWeight: 700, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{fullName}</span>
      {nickname && <span style={{ fontSize: "0.85em", fontWeight: 400, fontStyle: "italic", color: COLORS.amber, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{nickname}</span>}
      {location && (
        <span style={{ fontSize: "0.8em", fontWeight: 400, color: COLORS.inkSoft, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", display: "inline-flex", alignItems: "center", gap: "4px" }}>
          {location}
          {country && <CountryFlagImg country={country} size={14} />}
        </span>
      )}
    </span>
  );
}

// Ordre de priorité du contenu du rond : photo, puis emoji, puis `fallbackImageUrl` (un picto
// image, occupant `fallbackImageScale` du rond), puis l'icône `fallbackIcon` (le « B » Bibamus
// par défaut).
// Texte sur une seule ligne qui, s'il est trop long pour sa place, défile doucement (pause, aller jusqu'au bout, pause, retour) au lieu d'être coupé par « … ».
// Si le texte tient, il reste fixe. Si la personne a demandé moins d'animations (réglage du téléphone), on garde le « … ». `style` : mise en forme de l'appelant (graisse, minWidth…).
// Seules les lignes visibles à l'écran sont mesurées et animées (une longue liste de Bibax ne ralentit pas le téléphone) : au repos, le texte est simplement coupé au bord.
let scrollTextObserver = null;
const scrollTextCallbacks = new WeakMap();
function watchVisibility(el, callback) {
  if (typeof IntersectionObserver === "undefined") {
    callback(true);
    return () => {};
  }
  if (!scrollTextObserver) {
    scrollTextObserver = new IntersectionObserver((entries) => entries.forEach((e) => { const f = scrollTextCallbacks.get(e.target); if (f) f(e.isIntersecting); }), { rootMargin: "60px" });
  }
  scrollTextCallbacks.set(el, callback);
  scrollTextObserver.observe(el);
  return () => {
    scrollTextObserver.unobserve(el);
    scrollTextCallbacks.delete(el);
  };
}

export function ScrollText({ children, style }) {
  const outerRef = useRef(null);
  const innerRef = useRef(null);
  const [dist, setDist] = useState(0);
  const [visible, setVisible] = useState(false);
  const still = typeof window !== "undefined" && !!window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  useEffect(() => {
    if (still || !outerRef.current) return undefined;
    return watchVisibility(outerRef.current, setVisible);
  }, [still]);
  useLayoutEffect(() => {
    if (still || !visible || !outerRef.current || !innerRef.current) return undefined;
    const measure = () => {
      const d = innerRef.current.offsetWidth - outerRef.current.clientWidth;
      setDist(d > 1 ? Math.ceil(d) : 0);
    };
    measure();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    if (ro) ro.observe(outerRef.current);
    return () => {
      if (ro) ro.disconnect();
    };
  }, [children, still, visible]);
  if (still) return <span style={{ display: "block", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", ...style }}>{children}</span>;
  return (
    <span ref={outerRef} style={{ display: "block", whiteSpace: "nowrap", overflow: "hidden", ...style }}>
      <span ref={innerRef} style={{ display: "inline-block", ...(visible && dist ? { animation: `bibaScrollText ${Math.max(5, 3 + dist / 20)}s ease-in-out infinite`, "--scroll-dist": `-${dist}px` } : null) }}>{children}</span>
    </span>
  );
}

// La pastille grise « N Bibax en commun » (Mehdi, 2026-11-18 : la pastille des Suggestions de l'accueil lui plaît, reprise partout ailleurs, sans icône Bibax).
// `n` : le nombre (0 compris) ; `style` : retouches de l'appelant ; le reste (data-…) est passé tel quel. Pas d'icône (Mehdi, 2026-11-18, y compris sur le carrousel de l'accueil, qui en avait une au début).
// Dans une colonne flex, l'appelant l'enveloppe dans un <div> pour qu'elle garde sa largeur de texte.
export function MutualPill({ n, style = null, ...rest }) {
  return (
    <span {...rest} style={{ display: "inline-flex", alignItems: "center", background: COLORS.paperAlt, borderRadius: "999px", padding: "3px 9px", fontSize: "10.5px", color: COLORS.inkSoft, whiteSpace: "nowrap", flexShrink: 0, ...style }}>
      {mutualLabel(n)}
    </span>
  );
}

export function EntityAvatar({ photoUrl, photoEmoji, size = 40, onClick, fallbackIcon = "bibamus-monogram", fallbackColor = COLORS.amber, fallbackImageUrl, fallbackImageScale = 0.62 }) {
  const fallbackImageSize = Math.round(size * fallbackImageScale);
  const content = photoUrl ? null : photoEmoji ? photoEmoji : fallbackImageUrl ? (
    <img src={fallbackImageUrl} alt="" style={{ width: `${fallbackImageSize}px`, height: `${fallbackImageSize}px`, objectFit: "contain", display: "block" }} />
  ) : <NavIcon name={fallbackIcon} size={Math.round(size * 0.58)} color={fallbackColor} />;
  const style = {
    width: `${size}px`,
    height: `${size}px`,
    borderRadius: "50%",
    background: photoUrl ? `${COLORS.paperAlt} url(${photoUrl}) center/cover no-repeat` : COLORS.paperAlt,
    border: `2px solid ${COLORS.paperAlt}`,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
    fontSize: `${Math.round(size * 0.42)}px`,
  };
  if (onClick) {
    return (
      <button onClick={onClick} style={{ ...style, cursor: "pointer", padding: 0 }}>
        {content}
      </button>
    );
  }
  return <span style={style}>{content}</span>;
}

// Rond de profil des cartes de Bibax (Mehdi, 2026-11-17 ; même règle que les lignes de PlaceChecks et DrinkChecks) : « Mes Bibax » (liste, demandes reçues et envoyées, suggestions), « Bibax en commun »
// et « Voir tout » des suggestions. Partout le même : 48 px, à 6 px du bord gauche de la carte, le texte démarrant à 64 px. Le rond déborde vers la gauche — dans la marge de la carte — et vers le haut
// et le bas — dans l'espace au-dessus et au-dessous — : `flowWidth` × `flowHeight` est la place qu'il prend vraiment dans la ligne (ce qui décide du départ du texte et de la hauteur de la carte).
export const CARD_AVATAR = 48;
export const avatarOverhang = (flowWidth, flowHeight) => {
  const extra = CARD_AVATAR - flowHeight; // partagé entre le haut et le bas, en pixels entiers
  return `-${Math.floor(extra / 2)}px 0 -${Math.ceil(extra / 2)}px -${CARD_AVATAR - flowWidth}px`;
};
// Rond d'une carte de demande ou de suggestion (marge de 12 px + bordure de 2 px à gauche, texte à 64 px : place prise 40 × 36).
export function RequestCardAvatar({ photoUrl }) {
  return (
    <span style={{ display: "flex", flexShrink: 0, margin: avatarOverhang(40, 36) }}>
      <EntityAvatar photoUrl={photoUrl} size={CARD_AVATAR} />
    </span>
  );
}

// Rond de profil d'un salon : la photo ou l'emoji de son lieu s'il en a un ; sinon, un salon
// @Home porte une maison et un salon @Event un feu d'artifice (au lieu du « B » Bibamus).
export function SalonAvatar({ event, venue, size = 48 }) {
  const place = salonSpecialPlace(event);
  return (
    <EntityAvatar
      photoUrl={venue ? venue.profilePhotoUrl : null}
      photoEmoji={venue ? venue.avatarEmoji : null}
      size={size}
      fallbackImageUrl={place === "home" ? homeSalonIconUrl : place === "event" ? eventSalonIconUrl : undefined}
    />
  );
}

export function HeaderAvatarButton({ size = 40 }) {
  const { avatarUrl, goToProfile } = React.useContext(ProfileNavContext);
  return (
    <button
      onClick={goToProfile}
      style={{
        width: `${size}px`,
        height: `${size}px`,
        borderRadius: "50%",
        background: COLORS.paperAlt,
        border: `2px solid ${COLORS.paperAlt}`,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
        cursor: "pointer",
        padding: 0,
        fontSize: `${Math.round(size * 0.42)}px`,
        overflow: "hidden",
      }}
      title="Mon profil"
      aria-label="Mon profil"
    >
      {avatarUrl ? (
        <img src={avatarUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
      ) : (
        <NavIcon name="default-avatar" size={Math.round(size * 0.58)} color={COLORS.amber} />
      )}
    </button>
  );
}

export function PageHeader({ onBack, style, right }) {
  const goHome = React.useContext(NavigationContext);
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", marginBottom: "14px", ...style }}>
      <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
        <button onClick={onBack} style={{ background: "none", border: "none", cursor: "pointer", padding: "4px", display: "flex", alignItems: "center" }} title="Retour" aria-label="Retour">
          <NavIcon name="back-triangle" size={22} color={COLORS.amber} />
        </button>
        <button onClick={goHome} style={{ background: "none", border: "none", cursor: "pointer", padding: "4px", display: "flex", alignItems: "center" }} title="Accueil" aria-label="Accueil">
          <NavIcon name="home" size={22} color={COLORS.amber} />
        </button>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
        {right}
        <HeaderAvatarButton />
      </div>
    </div>
  );
}

// Le pied de page reste en bas de la zone visible, juste au-dessus de la barre d'accès rapide, même quand la page est presque vide
// (demandé par Mehdi le 2027-01-01, 22:59 : avant, il suivait le contenu et remontait très haut) ; si la barre d'accès rapide est repliée,
// la zone de contenu grandit et le pied de page descend avec elle. Méthode : `margin-top: auto` dans l'écran (colonne `display: flex; flex-direction: column; flex: 1`),
// l'espace minimum de 24 px passe en `padding-top`. Rien ne change quand le parent n'est pas une colonne flex (le pied de page garde sa marge de 24 px), ni quand un élément
// juste avant est déjà poussé en bas par `margin-top: auto` (un bouton principal collé en bas : l'espace libre serait coupé en deux et le bouton remonterait).
function usePinnedToBottom(ref) {
  const [pinned, setPinned] = useState(false);
  React.useLayoutEffect(() => {
    const node = ref.current;
    const parent = node && node.parentElement;
    if (!parent) return;
    const cs = window.getComputedStyle(parent);
    let next = cs.display.indexOf("flex") !== -1 && cs.flexDirection === "column";
    for (let sibling = node.previousElementSibling; next && sibling; sibling = sibling.previousElementSibling) {
      if (sibling.style.marginTop === "auto" || /^auto\b/.test(sibling.style.margin)) next = false;
    }
    setPinned((previous) => (previous === next ? previous : next));
  });
  return pinned;
}

export function PageFooterNav({ onBack, hideBorder = false }) {
  const goHome = React.useContext(NavigationContext);
  const ref = React.useRef(null);
  const pinned = usePinnedToBottom(ref);
  return (
    <div ref={ref} data-page-footer style={pinned ? { marginTop: "auto", paddingTop: "24px", flexShrink: 0 } : { marginTop: "24px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", paddingTop: "18px", borderTop: hideBorder ? "none" : `1px solid ${COLORS.paperAlt}` }}>
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <button onClick={onBack} style={{ background: "none", border: "none", cursor: "pointer", padding: "6px", display: "flex", alignItems: "center" }} title="Retour" aria-label="Retour">
            <NavIcon name="back-triangle" size={22} color={COLORS.amber} />
          </button>
          <button onClick={goHome} style={{ background: "none", border: "none", cursor: "pointer", padding: "6px", display: "flex", alignItems: "center" }} title="Accueil" aria-label="Accueil">
            <NavIcon name="home" size={22} color={COLORS.amber} />
          </button>
        </div>
        <HeaderAvatarButton />
      </div>
    </div>
  );
}

export function BackFooterLink({ onClick, label }) {
  return <PageFooterNav onBack={onClick} />;
}

// Icône vert fluo dans un rond sombre, placée devant le texte des boutons principaux : la coche des boutons de
// validation (PrimaryButton withCheck), ou une autre icône (PrimaryButton badgeIcon="door-enter" pour « Rejoindre »).
// `muted` : bouton inactif, l'icône passe en gris pour ne pas paraître active.
// La porte « Rejoindre », plus détaillée qu'une coche, a besoin d'un rond et d'une icône un peu plus grands pour rester lisible.
const ICON_BADGE_SIZES = { "door-enter": { circle: 24, icon: 16 } };
export function IconBadge({ name = "check", muted = false }) {
  const { circle, icon } = ICON_BADGE_SIZES[name] || { circle: 20, icon: 13 };
  return (
    <span style={{ width: `${circle}px`, height: `${circle}px`, borderRadius: "50%", background: COLORS.paper, display: "inline-flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
      <NavIcon name={name} size={icon} color={muted ? COLORS.inkSoft : COLORS.amber} />
    </span>
  );
}

export function PrimaryButton({ children, onClick, disabled, style, withCheck = false, badgeIcon }) {
  const badge = badgeIcon || (withCheck ? "check" : null);
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      style={{
        background: disabled ? COLORS.paperAlt : COLORS.amber,
        color: disabled ? COLORS.inkSoft : COLORS.paper,
        border: "none",
        borderRadius: "10px",
        padding: "14px 20px",
        fontWeight: 700,
        fontSize: "16px",
        fontFamily: "'Work Sans', sans-serif",
        cursor: disabled ? "not-allowed" : "pointer",
        ...(badge ? { display: "flex", alignItems: "center", justifyContent: "center", gap: "9px" } : null),
        ...style,
      }}
    >
      {badge && <IconBadge name={badge} muted={disabled} />}
      {children}
    </button>
  );
}

// Une carte d'un écran d'entrée de Mon Profil (« Mes Produits », « Mes Favoris » ; décidé par Mehdi, 2026-11-17) : un rond de 48 px avec l'icône de la liste à gauche, le titre, et à droite le nombre d'éléments en vert fluo dans une colonne plus
// sombre qui va du haut en bas de la carte, avec un trait fin à gauche (comme la colonne du chiffre des lignes de DrinkChecks et PlaceChecks). Pas de sous-texte.
export function HubCard({ title, count, countText = null, icon, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={count === null ? title : `${title}, ${countText ?? formatCount(count)}`}
      style={{ width: "100%", textAlign: "left", background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "14px", color: COLORS.ink, font: "inherit", cursor: "pointer", display: "flex", alignItems: "center", gap: "12px", padding: "14px 0 14px 14px", overflow: "hidden" }}
    >
      <span style={{ width: "48px", height: "48px", borderRadius: "50%", background: COLORS.paperAlt, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>{icon}</span>
      <span style={{ flex: 1, minWidth: 0, fontWeight: 700, fontSize: "16px" }}>{title}</span>
      <span
        style={{
          alignSelf: "stretch",
          minWidth: "64px",
          boxSizing: "border-box",
          padding: "0 10px",
          margin: "-14px 0 -14px 4px",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: COLORS.paper,
          borderLeft: `1px solid ${COLORS.paperAlt}`,
          fontFamily: "'Urbanist', sans-serif",
          fontWeight: 800,
          fontSize: "22px",
          color: COLORS.amber,
        }}
      >
        {count === null ? "\u00A0" : formatCount(count)}
      </span>
    </button>
  );
}


// `singleLine` (Mon Profil, Mehdi 2026-11-17) : icône + titre sur UNE seule ligne — carte plus basse (marges de 12 px), titre de 14 px au plus qui rétrécit sur les petits écrans
// pour toujours tenir sur une ligne (« Mon Historique » est le plus long), `badge` à cheval sur le bord haut de la carte (il ne peut plus se poser sur la ligne du titre), en rose fluo.
export function ActionCard({ icon, title, subtitle, onClick, highlight, disabled, badge, singleLine = false }) {
  const badgeStyle = {
    position: "absolute",
    top: singleLine ? "-7px" : "10px",
    right: singleLine ? "12px" : "10px",
    fontSize: "9px",
    fontWeight: 700,
    letterSpacing: "0.5px",
    color: singleLine ? COLORS.pinkFluo : COLORS.redFluo,
    background: COLORS.paperAlt,
    borderRadius: "999px",
    padding: "3px 8px",
  };
  // singleLine : la pastille est posée à côté de la carte et non dedans, pour que l'opacité d'une carte grisée ne la ternisse pas (le rose fluo reste fluo).
  const outsideBadge = singleLine && badge;
  const card = (
    <button
      onClick={disabled ? undefined : onClick}
      disabled={disabled}
      style={{
        position: "relative",
        textAlign: "left",
        display: "flex",
        alignItems: "center",
        gap: singleLine ? "10px" : "12px",
        background: COLORS.surface,
        color: COLORS.ink,
        border: `2px solid ${highlight ? COLORS.amber : COLORS.paperAlt}`,
        borderRadius: "12px",
        padding: singleLine ? "12px" : "14px 16px",
        cursor: disabled ? "not-allowed" : "pointer",
        opacity: disabled ? 0.55 : 1,
        width: "100%",
      }}
    >
      {icon && <span style={{ fontSize: "22px", display: singleLine ? "flex" : undefined, flexShrink: 0 }}>{icon}</span>}
      <span style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
        <span style={{ fontWeight: 700, fontSize: singleLine ? "min(14px, calc((100vw - 50px) / 15 - 7.9px))" : "15px", whiteSpace: singleLine ? "nowrap" : undefined }}>{title}</span>
        <span style={{ fontSize: "12.5px", opacity: 0.75, marginTop: "2px" }}>{subtitle}</span>
      </span>
      {badge && !outsideBadge && <span style={badgeStyle}>{badge}</span>}
    </button>
  );
  if (!outsideBadge) return card;
  return (
    <div style={{ position: "relative" }}>
      {card}
      <span style={badgeStyle}>{badge}</span>
    </div>
  );
}

// La pastille (« Soon ») est posée à cheval sur le bord haut de la tuile, en rose fluo comme celle des cartes de Mon Profil, et HORS de la zone grisée : l'opacité d'une tuile grisée ne la ternit pas
// (décidé par Mehdi, 2026-11-17).
export function CategoryTile({ iconElement, title, subtitle, onClick, badge, countBadge = 0, disabled }) {
  const tile = (
    <button
      onClick={disabled ? undefined : onClick}
      disabled={disabled}
      style={{
        textAlign: "left",
        display: "flex",
        flexDirection: "column",
        gap: "8px",
        // Fond bleuté (surface), comme les blocs BibaLive et les suggestions rapides (décision de Mehdi, 2026-11-12).
        background: COLORS.surface,
        border: `2px solid ${COLORS.paperAlt}`,
        borderRadius: "14px",
        padding: "12px 14px",
        cursor: disabled ? "not-allowed" : "pointer",
        opacity: disabled ? 0.55 : 1,
        position: "relative",
        minHeight: "80px",
        flex: 1,
        minWidth: 0,
      }}
    >
      {countBadge > 0 && (
        <span
          style={{
            position: "absolute",
            top: "10px",
            right: "10px",
            minWidth: "20px",
            height: "20px",
            borderRadius: "999px",
            background: COLORS.redFluo,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "0 5px",
            boxSizing: "border-box",
            fontSize: "11px",
            fontWeight: 700,
            color: "#fff",
            lineHeight: 1,
          }}
        >
          {countBadge > 99 ? "99+" : countBadge}
        </span>
      )}
      {iconElement && <span style={{ display: "flex", lineHeight: 0 }}>{iconElement}</span>}
      <span>
        <span style={{ display: "flex", alignItems: "center", gap: "6px" }}>
          <span style={{ width: "4px", height: "14px", background: COLORS.amber, borderRadius: "2px", flexShrink: 0 }} />
          <span style={{ fontWeight: 700, fontSize: "14.5px", color: COLORS.ink }}>{title}</span>
        </span>
        {subtitle && <span style={{ fontSize: "11.5px", opacity: 0.7, color: COLORS.ink, display: "block", marginTop: "2px" }}>{subtitle}</span>}
      </span>
    </button>
  );
  return (
    <div style={{ position: "relative", display: "flex" }}>
      {tile}
      {badge && (
        <span
          style={{
            position: "absolute",
            top: "-7px",
            right: "12px",
            fontSize: "9px",
            fontWeight: 700,
            letterSpacing: "0.5px",
            color: COLORS.pinkFluo,
            background: COLORS.paperAlt,
            borderRadius: "999px",
            padding: "3px 8px",
          }}
        >
          {badge}
        </span>
      )}
    </div>
  );
}

export function MoneyAmount({ value, currency, centered = false, jetonIconSize = 14, jetonIcon = "blue" }) {
  if (currency === "jeton") {
    const n = Math.round(value * 10) / 10;
    const numPart = n % 1 === 0 ? formatCount(n) : n.toFixed(1);
    return (
      <span style={{ display: "inline-flex", alignItems: "center", gap: "7px" }}>
        {numPart} {jetonIcon === "pink" ? <TokenPinkIcon size={jetonIconSize} /> : jetonIcon === "cyan" ? <TokenCyanIcon size={jetonIconSize} /> : <NavIcon name="jeton-token" size={jetonIconSize} color="#0040ef" />}
      </span>
    );
  }
  const formatted = formatMoney(value, currency);
  if (currency !== "euro") return formatted;
  const numPart = formatted.replace(" €", "");
  if (centered) {
    return (
      <span style={{ position: "relative", display: "inline-block" }}>
        {numPart}
        <span style={{ position: "absolute", left: "100%", top: "50%", transform: "translateY(-50%)", marginLeft: "2px", fontSize: "0.5em", color: COLORS.inkSoft, fontWeight: 600 }}>€</span>
      </span>
    );
  }
  return (
    <>
      {numPart} <span style={{ fontSize: "0.5em", color: COLORS.inkSoft, fontWeight: 600 }}>€</span>
    </>
  );
}

export function BottomNav({ screen, onNavigate, onGoToSessionHub, unreadNotifications = 0, bibaPingVisible = true, hidden = false }) {
  // Hauteur réelle de la barre : sert à la replier complètement (la zone de contenu récupère sa place).
  const barRef = React.useRef(null);
  const [barHeight, setBarHeight] = useState(56);
  React.useLayoutEffect(() => {
    const node = barRef.current;
    if (!node) return undefined;
    const measure = () => setBarHeight(node.offsetHeight || 56);
    measure();
    if (typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  // Messages non lus — chargé ici plutôt que reçu en propriété : la barre est présente sur
  // tous les écrans, c'est le seul endroit qui en a besoin en permanence.
  const [unreadMessages, setUnreadMessages] = useState(0);
  const refreshUnread = React.useCallback(() => {
    loadMyUnreadMessageCount().then(setUnreadMessages);
  }, []);

  // Relevé à chaque changement d'écran — c'est ce qui met la pastille à jour dès qu'on sort
  // d'une conversation, où les messages viennent d'être marqués comme lus.
  React.useEffect(() => {
    refreshUnread();
  }, [screen, refreshUnread]);

  // Temps réel : la pastille s'incrémente dès qu'un message arrive, sans attendre. Le relevé
  // périodique reste en filet, au cas où l'abonnement saute (réseau coupé, onglet en veille).
  React.useEffect(() => {
    // Deux sources : l'arrivée d'un message, et la lecture d'une conversation — cette
    // dernière ne produit aucun événement temps réel.
    const unsubscribeRead = onConversationRead(refreshUnread);
    const unsubscribe = subscribeToMyMessages(() => {
      refreshUnread();
    });
    const interval = setInterval(refreshUnread, 120000);
    return () => {
      unsubscribe();
      unsubscribeRead();
      clearInterval(interval);
    };
  }, [refreshUnread]);

  const items = [
    { key: "home", label: "Home", accent: "", icon: "ti-home" },
    { key: "bibaPulse", label: "Biba", accent: "Pulse", icon: "ti-activity" },
  ];
  const active = (key) => screen === key;

  return (
    <div
      ref={barRef}
      aria-hidden={hidden}
      style={{
        width: "100%",
        flexShrink: 0,
        background: COLORS.surface,
        borderTop: `2px solid ${COLORS.paperAlt}`,
        display: "flex",
        justifyContent: "space-around",
        alignItems: "flex-end",
        padding: "4px 4px calc(6px + env(safe-area-inset-bottom, 0px))",
        // Repliée : la barre glisse hors de l'écran et ne prend plus de place (marge négative égale
        // à sa hauteur) ; la zone de contenu s'agrandit d'autant.
        marginBottom: hidden ? -barHeight : 0,
        transform: hidden ? `translateY(${barHeight}px)` : "none",
        transition: "transform 0.25s ease, margin-bottom 0.25s ease",
        pointerEvents: hidden ? "none" : "auto",
      }}
    >
      {items.map((item) => (
        <button
          key={item.key}
          data-tour={item.key === "bibaPulse" ? "pulse" : undefined}
          onClick={() => onNavigate(item.key)}
          style={{ background: "none", border: "none", cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", gap: "2px", padding: "3px 8px", flex: 1 }}
        >
          <NavIcon name={item.icon.slice(3)} size={20} color={active(item.key) ? COLORS.pinkFluo : COLORS.amber} />
          <span style={{ fontSize: "10px", fontWeight: active(item.key) ? 700 : 600 }}>
            <span style={{ color: COLORS.ink }}>{item.label}</span>
            <span style={{ color: active(item.key) ? COLORS.pinkFluo : COLORS.amber }}>{item.accent}</span>
          </span>
        </button>
      ))}

      <button
        data-tour="go"
        onClick={onGoToSessionHub}
        style={{
          background: "none",
          border: "none",
          cursor: "pointer",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: "3px",
          padding: 0,
          flex: 1,
          position: "relative",
        }}
      >
        <span
          style={{
            width: "56px",
            height: "56px",
            borderRadius: "50%",
            background: active("sessionHub") ? COLORS.pinkFluo : COLORS.paperAlt,
            border: `3px solid ${COLORS.surface}`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            marginTop: "-30px",
            boxShadow: "0 4px 10px rgba(0,0,0,0.35)",
          }}
        >
          <NavIcon name="bibago-nav" size={22} color={active("sessionHub") ? COLORS.paper : COLORS.amber} />
        </span>
        <span style={{ fontSize: "10px", fontWeight: active("sessionHub") ? 700 : 600 }}>
          <span style={{ color: COLORS.ink }}>Biba</span>
          <span style={{ color: active("sessionHub") ? COLORS.pinkFluo : COLORS.amber }}>Go</span>
        </span>
      </button>

      {bibaPingVisible && (
      <button
        onClick={() => onNavigate("bibaPing")}
        style={{ background: "none", border: "none", cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", gap: "2px", padding: "3px 8px", flex: 1 }}
      >
        {/* Icône fournie en SVG : contrainte en hauteur uniquement, pour ne pas déformer un
            ratio non carré. Deux fichiers plutôt qu'une couleur pilotée par le code, car la
            couleur d'un SVG importé en image n'est pas modifiable ici. */}
        <span style={{ position: "relative", display: "inline-block", lineHeight: 0 }}>
          <img src={active("bibaPing") ? bibaPingActiveIconUrl : bibaPingIconUrl} alt="" style={{ height: "20px" }} />
          {unreadMessages > 0 && (
            <span
              style={{
                position: "absolute",
                top: "-6px",
                right: "-10px",
                minWidth: "16px",
                height: "16px",
                borderRadius: "999px",
                background: "#FF3B3B",
                border: `2px solid ${COLORS.surface}`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                padding: "0 3px",
                boxSizing: "border-box",
                fontSize: "9px",
                fontWeight: 700,
                color: "#fff",
                lineHeight: 1,
              }}
            >
              {unreadMessages > 9 ? "9+" : unreadMessages}
            </span>
          )}
        </span>
        <span style={{ fontSize: "10px", fontWeight: active("bibaPing") ? 700 : 600 }}>
          <span style={{ color: COLORS.ink }}>Biba</span>
          <span style={{ color: active("bibaPing") ? COLORS.pinkFluo : COLORS.amber }}>Ping</span>
        </span>
      </button>
      )}

      <button
        onClick={() => onNavigate("notificationsFeed")}
        style={{ background: "none", border: "none", cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", gap: "2px", padding: "3px 8px", flex: 1, position: "relative" }}
      >
        <span style={{ position: "relative", display: "inline-block", lineHeight: 0 }}>
          <NavIcon name="bell" size={22} color={active("notificationsFeed") ? COLORS.pinkFluo : COLORS.amber} />
          {unreadNotifications > 0 && (
            <span
              style={{
                position: "absolute",
                top: "-6px",
                right: "-10px",
                minWidth: "16px",
                height: "16px",
                borderRadius: "999px",
                background: "#FF3B3B",
                border: `2px solid ${COLORS.surface}`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                padding: "0 3px",
                boxSizing: "border-box",
                fontSize: "9px",
                fontWeight: 700,
                color: "#fff",
                lineHeight: 1,
              }}
            >
              {unreadNotifications > 9 ? "9+" : unreadNotifications}
            </span>
          )}
        </span>
        <span style={{ fontSize: "10px", fontWeight: active("notificationsFeed") ? 700 : 600, color: COLORS.ink }}>Notifications</span>
      </button>
    </div>
  );
}
