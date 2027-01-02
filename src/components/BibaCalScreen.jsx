// ============================================================
// BibaCal : les événements (concerts, soirées DJ de bar…) près de soi, en Belgique pour l'instant.
//
// Le point de départ est la position de l'appareil (demandée à la main, par le bouton « Events autour de moi » ; seul le cas où le navigateur l'a déjà accordée
// la lit tout de suite, sans aucune fenêtre de demande) ou, si elle est refusée ou absente, une commune choisie à la main (géocodée comme celle du profil).
// La liste, de jour en jour, se règle par un rayon (curseur de 5 à 100 km) et une catégorie. Un événement s'ouvre en surcouche (sa fiche), d'où l'on ouvre le lieu.
// Retour d'une fiche de lieu : la norme des listes de l'app (`useListReturn`), la page se remet comme on l'avait laissée.
// Les événements ne s'encodent pas ici : voir docs/DATABASE.md, « BibaCal ».
// ============================================================
import React, { useState, useEffect, useRef, useContext } from "react";
import { createPortal } from "react-dom";
import { COLORS, COUNTRY_ISO_CODES, EVENT_CATEGORIES } from "../constants.js";
import { FeatureTitle, TitlePlusButton } from "./FeatureTitle.jsx";
import { NavIcon } from "./icons.jsx";
import { RadiusRange } from "./RadiusRange.jsx";
import { PageHeader, PageFooterNav, PrimaryButton, EntityAvatar, SalonAvatar, BlockTitle } from "./ui.jsx";
import { CategoryChips } from "./CheckListParts.jsx";
import { ScreenTitle } from "./MyFavoritesScreen.jsx";
import { CityAutocomplete } from "./CityAutocomplete.jsx";
import { useGeolocation } from "../hooks/useGeolocation.js";
import { useListReturn } from "../hooks/useListReturn.js";
import { geocodeCityForProfile, lookupUsername } from "../data/sharedDirectories.js";
import { eventCategoryNames, loadEventCategories, countdownParts, formatTime, formatDayLong, groupEventsByDay, groupEventsByPlace, CAL_VIEWS, CAL_DEFAULT_VIEW, CAL_RADIUS, CAL_PERIOD_DEFAULT, normalizeCalView, normalizeCalRadius, normalizeCalPeriod, eventInPeriod, hasEndHour, hasNoHours, endsOnAnotherDay, isMultiDay, lastDayOf, loadNearbyEvents, loadEventById, loadMyPrivateEvents, loadPrivateEventById, loadPrivateEventHiddenInfo, loadPrivateEventRoomCode, privateEventBand, fromTimeText, timeModeText, loadEventParticipation, setEventParticipation, loadEventParticipants, withParticipationLevel, participationLabel, PARTICIPATION_STATES, PRIVATE_EVENT_MAX_INVITEES, loadPrivateEventInviteeIds, inviteToPrivateEvent, inviteClubToPrivateEvent, cancelPrivateEvent, removePrivateEventInvitee } from "../data/bibaCal.js";
import { downloadEventIcs } from "../data/eventIcs.js";
import { BibaCalMap } from "./BibaCalMap.jsx";
import { PrivateEventForm } from "./PrivateEventForm.jsx";
import { PrivateEventInvitePicker } from "./PrivateEventInvitePicker.jsx";
import { askConfirm } from "./ConfirmDialog.jsx";
import { ReportModal, ReportIcon } from "./ReportModal.jsx";
import { notify } from "./MessageToast.jsx";
import { ProfileNavContext } from "../contexts.js";
import { venueStreetLine, venuePostalCityLine } from "../utils.js";

const formatDistance = (m) => (m == null ? "" : m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(1)} km`);

const inputStyle = {
  width: "100%",
  boxSizing: "border-box",
  padding: "12px 14px",
  borderRadius: "12px",
  border: `2px solid ${COLORS.paperAlt}`,
  background: COLORS.surface,
  color: COLORS.ink,
  fontSize: "16px",
};

// Le curseur du rayon (le curseur lui-même est `RadiusRange`, partagé avec Paramètres > Fonctionnalités > BibaCal > Rayon par défaut).
function RadiusSlider({ value, onCommit }) {
  return (
    <div data-cal-radius style={{ borderTop: `1px solid ${COLORS.paperAlt}`, paddingTop: "10px", paddingBottom: "10px" }}>
      <RadiusRange value={value} onCommit={onCommit} title={<span style={{ fontSize: "12.5px", fontWeight: 700, color: COLORS.ink }}>Rayon</span>} />
    </div>
  );
}

// Une ligne d'événement : le rond du lieu, le titre, « lieu · commune », puis l'heure (ou « En cours » ; « Toute la journée », « Toute la soirée », « Journée + soirée » sans heures),
// les catégories (« Souper + Concert + Soirée DJ ») et la distance.
// Cette dernière ligne peut passer sur deux lignes : plusieurs catégories ne cachent jamais la distance.
function EventRow({ event, categoryList, now, last, onClick }) {
  // Un événement privé annulé reste dans la liste, titre barré et « Annulé » à la place de l'heure (décidé par Mehdi le 2026-12-24 ; SQL 26).
  const cancelled = event.isPrivate && event.status === "cancelled";
  // Masqué par la modération (SQL 33, décidé par Mehdi le 2026-12-26) : seul l'organisateur le voit encore ; « Masqué par la modération » à la place de l'heure, titre grisé (choix de Claude : sans le barrer).
  const hidden = event.isPrivate && event.status === "hidden";
  const started = event.startsAt <= now;
  const categories = eventCategoryNames(event, categoryList).join(" + ");
  const where = [event.venue.name, event.venue.city].filter(Boolean).join(" · ");
  return (
    <button
      type="button"
      data-event-row={event.id}
      onClick={onClick}
      style={{ display: "flex", alignItems: "center", gap: "12px", width: "100%", background: "none", border: "none", borderBottom: last ? "none" : `1px solid ${COLORS.paperAlt}`, padding: "10px 0", textAlign: "left", cursor: "pointer", color: COLORS.ink }}
    >
      <EntityAvatar photoUrl={event.venue.profilePhotoUrl} photoEmoji={event.venue.avatarEmoji} size={44} />
      <span style={{ flex: 1, minWidth: 0 }}>
        {/* Un événement privé porte un petit cadenas gris devant son titre (décidé par Mehdi le 2026-12-24). */}
        <span style={{ display: "flex", alignItems: "center", gap: event.isPrivate ? "5px" : 0, fontSize: "14.5px", fontWeight: 700 }}>
          {event.isPrivate && <span data-event-row-lock style={{ display: "flex", flexShrink: 0 }}><NavIcon name="lock" size={13} color={COLORS.inkSoft} /></span>}
          <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", ...(cancelled ? { textDecoration: "line-through", color: COLORS.inkSoft } : hidden ? { color: COLORS.inkSoft } : {}) }}>{event.title}</span>
        </span>
        <span style={{ display: "block", fontSize: "12px", color: COLORS.inkSoft, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{where}</span>
        <span style={{ display: "block", fontSize: "12px", color: COLORS.inkSoft, marginTop: "1px", overflowWrap: "anywhere" }}>
          {cancelled ? (
            <span data-event-row-cancelled style={{ color: COLORS.pinkFluo, fontWeight: 700 }}>Annulé</span>
          ) : hidden ? (
            <span data-event-row-hidden style={{ color: COLORS.pinkFluo, fontWeight: 700 }}>Masqué par la modération</span>
          ) : (
            <span style={{ color: COLORS.amber, fontWeight: 700 }}>{!hasEndHour(event) ? timeModeText(event) : started ? "En cours" : formatTime(event.startsAt)}</span>
          )}
          {categories && ` · ${categories}`}
          {event.distanceMeters != null && ` · ${formatDistance(event.distanceMeters)}`}
        </span>
      </span>
      <NavIcon name="chevron-right" size={14} color={COLORS.inkSoft} />
    </button>
  );
}

// La fiche d'un événement, en surcouche plein écran par-dessus la liste (qui reste telle quelle dessous).
// Les petits ronds des premiers participants (fiche) : le rond de profil, ou la silhouette Bibamus quand il n'y a pas de photo.
const PREVIEW_SIZE = 32;
// Le rond « +N » après les premiers ronds (N = les participants qu'on ne voit pas) : le texte rétrécit quand N compte beaucoup de chiffres, pour rester dans le rond.
const moreFontSize = (n) => (String(n).length <= 2 ? "12px" : String(n).length === 3 ? "11px" : "9.5px");

// La participation d'un événement (décidé par Mehdi le 2026-12-23) : trois pastilles « On Fire ! » (flamme), « Rappel » (cloche), « Nope ! » (main du signe de la paix) ; toucher la pastille
// allumée retire la réponse. Dessous, s'il y a des participants : « 3 On Fire · 2 Rappel » avec les premiers participants (mes Bibax d'abord) ; le toucher ouvre la liste de tous.
// Le changement s'affiche tout de suite et part 0,3 s après le dernier toucher. Si la lecture échoue (par exemple tant que le script SQL 8 n'est pas lancé), rien ne s'affiche.
const PARTICIPATION_DELAY_MS = 300;
const GOING_LEVEL = PARTICIPATION_STATES.find((state) => state.key === "going").level; // « On Fire ! »
// La couleur d'une pastille allumée (décidé par Mehdi le 2026-12-23) : « On Fire ! » vert fluo, « Rappel » bleu fluo, « Nope ! » rose fluo.
const PARTICIPATION_COLORS = { going: COLORS.amber, remind: COLORS.jetonFluo, out: COLORS.pinkFluo };
// Le fond des cadres de la fiche (date et heures, lieu, « Tu en es ?! »), un peu plus sombre que les autres cadres de l'app (décidé par Mehdi le 2026-12-23).
const EVENT_BLOCK_BG = COLORS.surface;
const VENUE_AVATAR_SIZE = 52;
const PARTICIPATION_ERRORS = {
  ended: "Cet événement est terminé.",
  cancelled: "Cet événement est annulé.",
  missing: "Cet événement n'est plus disponible.",
  failed: "Impossible pour le moment.\nRéessaie dans un instant.",
};
function EventParticipation({ event, onOpenParticipants, refreshKey, onAnswered = null, onLevel = null }) {
  const [part, setPart] = useState(null); // { myLevel (null, 0, 1 ou 2), goingCount, maybeCount }
  const [preview, setPreview] = useState([]);
  const [error, setError] = useState("");
  const confirmed = useRef(null); // le dernier état connu du serveur
  const pending = useRef(null); // réponse à envoyer { level } (touchers pas encore envoyés)
  const timer = useRef(null);
  const live = useRef(true);

  const load = async () => {
    const p = await loadEventParticipation(event.id);
    if (!live.current) return;
    confirmed.current = p;
    setPart(p);
    if (p && p.goingCount + p.maybeCount > 0) {
      const { participants } = await loadEventParticipants(event.id, { limit: 4 });
      if (live.current) setPreview(participants);
    } else {
      setPreview([]);
    }
  };

  useEffect(() => {
    live.current = true;
    load();
    return () => {
      live.current = false;
      // La fiche se ferme avant l'envoi : le dernier toucher part quand même.
      if (timer.current) clearTimeout(timer.current);
      if (pending.current) setEventParticipation(event.id, pending.current.level);
    };
  }, [event.id, refreshKey]);

  // Ma réponse remonte à la fiche (le compte à rebours ne s'affiche que pour « On Fire ! »), dès le toucher et pas seulement quand le serveur a répondu.
  const shownLevel = part ? part.myLevel : null;
  useEffect(() => {
    if (onLevel) onLevel(shownLevel);
  }, [shownLevel]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!part) return null;

  const send = async () => {
    timer.current = null;
    const wanted = pending.current;
    pending.current = null;
    if (!wanted) return;
    const result = await setEventParticipation(event.id, wanted.level);
    if (!live.current) return;
    if (result.error) {
      setError(PARTICIPATION_ERRORS[result.error]);
      setPart(confirmed.current);
      return;
    }
    await load();
    // La réponse est partie : la fiche peut en tirer les conséquences (la ligne BibaRoom d'un événement privé apparaît pour « On Fire ! » et « Rappel », disparaît pour « Nope ! »).
    if (live.current && onAnswered) onAnswered();
  };

  const choose = (level) => {
    setError("");
    const next = part.myLevel === level ? null : level;
    setPart(withParticipationLevel(part, next));
    pending.current = { level: next };
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(send, PARTICIPATION_DELAY_MS);
  };

  const total = part.goingCount + part.maybeCount;
  const countsLine = [part.goingCount > 0 ? `${part.goingCount} On Fire` : "", part.maybeCount > 0 ? `${part.maybeCount} Rappel` : ""].filter(Boolean).join(" · ");
  return (
    <>
      <div data-event-participation style={{ margin: "0 0 18px", background: EVENT_BLOCK_BG, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "12px", padding: "10px", boxSizing: "border-box" }}>
        <div style={{ margin: "0 2px 8px", display: "flex", alignItems: "center", gap: "6px", fontSize: "14.5px", fontWeight: 700, color: COLORS.ink }}>
          <NavIcon name="check" size={16} color={COLORS.amber} />
          Tu en es ?!
        </div>
        <div role="group" aria-label="Tu en es ?!" style={{ display: "flex", gap: "6px" }}>
          {PARTICIPATION_STATES.map((state) => {
            const on = part.myLevel === state.level;
            const onColor = PARTICIPATION_COLORS[state.key];
            return (
              <button
                key={state.key}
                type="button"
                data-participation-choice={state.key}
                data-selected={on ? "1" : "0"}
                aria-pressed={on}
                onClick={() => choose(state.level)}
                style={{ flex: "1 1 0", minWidth: 0, display: "flex", flexDirection: "column", alignItems: "center", gap: "4px", padding: "8px 2px 7px", borderRadius: "10px", border: `2px solid ${on ? onColor : COLORS.paperAlt}`, background: COLORS.paper, cursor: "pointer", fontFamily: "inherit" }}
              >
                <NavIcon name={state.icon} size={22} color={on ? onColor : COLORS.inkSoft} />
                <span style={{ fontSize: "12px", fontWeight: 700, color: on ? onColor : COLORS.ink, whiteSpace: "nowrap" }}>{state.label}</span>
              </button>
            );
          })}
        </div>
        {total > 0 && (
          <button
            type="button"
            data-participation-open
            onClick={onOpenParticipants}
            style={{ width: "100%", display: "flex", alignItems: "center", gap: "10px", background: "none", border: "none", borderTop: `1px solid ${COLORS.paperAlt}`, margin: "10px 0 0", padding: "10px 2px 0", cursor: "pointer", color: COLORS.ink, font: "inherit", boxSizing: "border-box" }}
          >
            <span data-participation-counts aria-label={countsLine} style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: "12px", fontSize: "12.5px", color: COLORS.inkSoft }}>
              {part.goingCount > 0 && <span style={{ display: "flex", alignItems: "center", gap: "4px", color: PARTICIPATION_COLORS.going }}><NavIcon name="flame" size={14} color={PARTICIPATION_COLORS.going} />{part.goingCount}</span>}
              {part.maybeCount > 0 && <span style={{ display: "flex", alignItems: "center", gap: "4px", color: PARTICIPATION_COLORS.remind }}><NavIcon name="bell" size={14} color={PARTICIPATION_COLORS.remind} />{part.maybeCount}</span>}
            </span>
            {preview.length > 0 && (
              <span style={{ display: "flex", alignItems: "center", paddingLeft: `${Math.round(PREVIEW_SIZE / 4)}px` }}>
                {preview.map((p) => (
                  <span key={p.userId} style={{ marginLeft: `-${Math.round(PREVIEW_SIZE / 4)}px`, display: "flex", borderRadius: "50%", boxShadow: `0 0 0 2px ${COLORS.surfaceAlt}` }}>
                    <EntityAvatar photoUrl={p.avatarUrl} photoEmoji={null} size={PREVIEW_SIZE} />
                  </span>
                ))}
                {total > preview.length && (
                  <span data-participation-more style={{ marginLeft: `-${Math.round(PREVIEW_SIZE / 4)}px`, width: `${PREVIEW_SIZE}px`, height: `${PREVIEW_SIZE}px`, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", boxSizing: "border-box", background: COLORS.paperAlt, boxShadow: `0 0 0 2px ${COLORS.surfaceAlt}`, fontSize: moreFontSize(total - preview.length), fontWeight: 700, color: COLORS.ink }}>
                    +{total - preview.length}
                  </span>
                )}
              </span>
            )}
            <NavIcon name="chevron-right" size={14} color={COLORS.inkSoft} />
          </button>
        )}
      </div>
      {error && <p data-participation-error style={{ margin: "-10px 0 18px", fontSize: "12.5px", color: COLORS.alert, whiteSpace: "pre-line" }}>{error}</p>}
    </>
  );
}

// La liste de tous les participants d'un événement. Classement (décidé par Mehdi le 2026-12-23, fait par le serveur) : moi toujours en premier (une barre dessous), puis, dans « Tous », mes Bibax (On Fire !, Rappel, Nope !),
// les autres On Fire !, les autres Rappel, les autres Nope !, avec une barre entre ces catégories ; chaque autre onglet = moi si ma réponse y est, puis mes Bibax, puis les autres, avec une barre entre les groupes. Dans un groupe, le plus ancien d'abord. Une ligne : rond de profil, prénom et nom, @nom,
// la pastille « Toi », la flamme, la cloche ou la main de la personne ; un Bibax confirmé porte en plus la petite icône Bibax à cheval sur le coin de son rond de profil (pas de pastille de texte, qui gênerait un long nom). Le titre est celui de l'événement (barre verte devant), puis quatre onglets de même largeur, icône au-dessus du texte,
// comme les trois pastilles de « Tu en es ?! » (décidé par Mehdi le 2026-12-23) : « Tous » (l'icône Bibax, trois silhouettes), « On Fire ! », « Rappel », « Nope ! » ; l'onglet allumé prend la couleur de sa réponse
// (« Tous » : blanc). Le filtre se fait dans la liste déjà lue ; un onglet vide alors qu'il reste des pages en lit la suite tout seul.
const PARTICIPANTS_PAGE = 100;
const pillStyle = { background: COLORS.paperAlt, borderRadius: "999px", padding: "0.25em 0.7em", fontSize: "10.5px", fontWeight: 700, color: COLORS.ink, flexShrink: 0 };
const PARTICIPANT_TABS = [{ key: "all", label: "Tous", icon: "bibax", level: null }, ...PARTICIPATION_STATES.map((s) => ({ key: s.key, label: s.label, icon: s.icon, level: s.level }))];
const PARTICIPANT_TAB_COLORS = { all: COLORS.ink, ...PARTICIPATION_COLORS };
// Les catégories, dans l'ordre du serveur (décidé par Mehdi le 2026-12-23) : moi, toujours seul en premier, puis mes Bibax confirmés (toutes réponses), les autres On Fire !, les autres Rappel, les autres Nope !.
// Une barre plus visible sépare deux catégories qui se suivent : dans « Tous », les quatre catégories ; dans chaque autre onglet, les Bibax et les autres (décidé par Mehdi le 2026-12-23).
// Événement privé, vu par son créateur : les invités sans réponse (niveau null) forment une dernière catégorie, après les Nope !, et ne se voient que dans « Tous ».
const participantCategory = (p) => (p.isMe ? -1 : p.isBibax ? 0 : p.level === 2 ? 1 : p.level === 1 ? 2 : p.level === 0 ? 3 : 4);
const CATEGORY_BAR = `2px solid ${COLORS.inkSoft}66`;

// `canRemove` : l'organisateur d'un événement privé encore actif voit une petite croix sur la ligne de chaque invité (décidé par Mehdi le 2026-12-25, SQL 26) ; fenêtre de confirmation,
// la personne n'est pas prévenue et peut être réinvitée plus tard.
function EventParticipantsOverlay({ event, onClose, onOpenProfile = null, canRemove = false }) {
  const [rows, setRows] = useState(null);
  const [removeError, setRemoveError] = useState("");
  const [removingId, setRemovingId] = useState(null);
  const [more, setMore] = useState(false);
  const [failed, setFailed] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [tab, setTab] = useState("all");
  // Toucher une ligne ouvre le profil de la personne (décidé par Mehdi le 2026-12-23). La liste ne donne que le compte et son @nom : le code Bibax, dont le profil a besoin,
  // se retrouve par la recherche exacte du @nom (`lookup_username`, aucun nouveau SQL). Une personne sans @nom (ou bloquée) n'a donc pas de ligne cliquable ; la mienne non plus.
  const [openingId, setOpeningId] = useState(null);
  const [openFailed, setOpenFailed] = useState(false);
  const openProfile = async (p) => {
    if (openingId) return;
    setOpenFailed(false);
    setOpeningId(p.userId);
    const found = await lookupUsername(p.username);
    setOpeningId(null);
    // Le @nom a pu changer de main depuis le chargement de la liste : on n'ouvre que le compte attendu.
    if (!found || found.kind !== "user" || !found.bibroCode || found.id !== p.userId) {
      setOpenFailed(true);
      return;
    }
    onOpenProfile(found.bibroCode);
  };

  useEffect(() => {
    let cancelled = false;
    loadEventParticipants(event.id, { limit: PARTICIPANTS_PAGE, offset: 0, includeOut: true }).then(({ participants, error }) => {
      if (cancelled) return;
      setFailed(error);
      setRows(participants);
      setMore(participants.length === PARTICIPANTS_PAGE);
    });
    return () => {
      cancelled = true;
    };
  }, [event.id]);

  const removeInvitee = async (p) => {
    if (removingId) return;
    setRemoveError("");
    const firstName = p.name || "cette personne";
    const ok = await askConfirm({
      title: `Retirer ${firstName} de l'événement ?`,
      message: (
        <>
          Cette personne ne sera pas prévenue.
          <br />
          L'événement disparaît de sa liste.
        </>
      ),
      confirmLabel: "Retirer",
      danger: true,
    });
    if (!ok) return;
    setRemovingId(p.userId);
    const result = await removePrivateEventInvitee(event.id, p.userId);
    setRemovingId(null);
    if (result.error) {
      setRemoveError(HOST_ERRORS[result.error === "self" ? "failed" : result.error] || HOST_ERRORS.failed);
      return;
    }
    setRows((prev) => (prev ? prev.filter((q) => q.userId !== p.userId) : prev));
  };

  const loadMore = async () => {
    setLoadingMore(true);
    const { participants, error } = await loadEventParticipants(event.id, { limit: PARTICIPANTS_PAGE, offset: rows.length, includeOut: true });
    setLoadingMore(false);
    if (error) return;
    setRows((prev) => [...prev, ...participants.filter((p) => !prev.some((q) => q.userId === p.userId))]);
    setMore(participants.length === PARTICIPANTS_PAGE);
  };

  // Un invité d'un événement privé ne voit jamais les Nope ! des autres (le serveur ne les lui donne pas) : pas d'onglet « Nope ! » pour lui. Le créateur garde les quatre onglets.
  const tabs = event.isPrivate && !event.isMine ? PARTICIPANT_TABS.filter((t) => t.key !== "out") : PARTICIPANT_TABS;
  const tabLevel = (tabs.find((t) => t.key === tab) || {}).level;
  const shown = rows === null ? [] : tabLevel === null ? rows : rows.filter((p) => p.level === tabLevel);
  // Un onglet vide alors que la liste a d'autres pages : on lit la suite (jusqu'à trouver quelqu'un ou à la fin de la liste).
  useEffect(() => {
    if (rows !== null && !failed && more && !loadingMore && tabLevel !== null && shown.length === 0) loadMore();
  }, [tab, rows, more]);

  return createPortal(
    <div
      role="dialog"
      aria-label="Participants"
      data-event-participants
      onClick={(e) => e.stopPropagation()}
      style={{ position: "fixed", inset: 0, zIndex: 3100, background: COLORS.paper, color: COLORS.ink, overflowY: "auto", overscrollBehavior: "contain", display: "flex", justifyContent: "center", fontFamily: "'Work Sans', sans-serif" }}
    >
      <div style={{ width: "100%", maxWidth: "480px", minHeight: "100%", display: "flex", flexDirection: "column", paddingTop: "env(safe-area-inset-top, 0px)" }}>
        <div style={{ padding: "8px 20px 28px", display: "flex", flexDirection: "column", flex: 1 }}>
          <PageHeader onBack={onClose} />
          <ScreenTitle>
            <span style={{ overflowWrap: "anywhere" }}>{event.title}</span>
          </ScreenTitle>
          {rows !== null && !failed && rows.length > 0 && (
            <div role="tablist" aria-label="Participants" style={{ display: "flex", gap: "6px", margin: "0 0 14px" }}>
              {tabs.map((t) => {
                const on = tab === t.key;
                const onColor = PARTICIPANT_TAB_COLORS[t.key];
                return (
                  <button
                    key={t.key}
                    type="button"
                    role="tab"
                    aria-selected={on}
                    data-participants-tab={t.key}
                    onClick={() => setTab(t.key)}
                    style={{ flex: "1 1 0", minWidth: 0, display: "flex", flexDirection: "column", alignItems: "center", gap: "4px", padding: "8px 2px 7px", borderRadius: "10px", border: `2px solid ${on ? onColor : COLORS.paperAlt}`, background: COLORS.surfaceAlt, cursor: "pointer", fontFamily: "inherit" }}
                  >
                    <NavIcon name={t.icon} size={22} color={on ? onColor : COLORS.inkSoft} />
                    <span style={{ fontSize: "12px", fontWeight: 700, color: on ? onColor : COLORS.ink, whiteSpace: "nowrap" }}>{t.label}</span>
                  </button>
                );
              })}
            </div>
          )}
          {rows === null && <p style={{ fontSize: "14px", color: COLORS.inkSoft }}>Chargement...</p>}
          {rows !== null && failed && <p style={{ fontSize: "14px", color: COLORS.alert, whiteSpace: "pre-line" }}>{"La liste n'a pas pu être chargée.\nRéessaie dans un instant."}</p>}
          {removeError && <p data-participant-remove-error style={{ margin: "0 0 12px", fontSize: "13px", color: COLORS.alert, whiteSpace: "pre-line" }}>{removeError}</p>}
          {openFailed && <p data-participant-error style={{ margin: "0 0 12px", fontSize: "13px", color: COLORS.alert, whiteSpace: "pre-line" }}>{"Ce profil n'a pas pu s'ouvrir.\nRéessaie dans un instant."}</p>}
          {rows !== null && !failed && (rows.length === 0 || (shown.length === 0 && !more)) && <p style={{ fontSize: "14px", color: COLORS.inkSoft }}>Personne pour l'instant.</p>}
          {rows !== null && shown.length > 0 && (
            <div style={{ background: COLORS.surfaceAlt, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "12px", overflow: "hidden" }}>
              {shown.map((p, i) => {
                const fullName = [p.name, p.lastName].filter(Boolean).join(" ") || "Bibax";
                const tappable = !!onOpenProfile && !p.isMe && !!p.username;
                const newCategory = i > 0 && participantCategory(p) !== participantCategory(shown[i - 1]);
                const rowStyle = { display: "flex", alignItems: "center", gap: "12px", padding: "10px 12px", borderTop: newCategory ? CATEGORY_BAR : "none" };
                const content = (
                  <>
                    <span style={{ position: "relative", display: "flex", flexShrink: 0 }}>
                      <EntityAvatar photoUrl={p.avatarUrl} photoEmoji={null} size={44} />
                      {!p.isMe && p.isBibax && (
                        <span role="img" aria-label="Bibax" data-participant-bibax style={{ position: "absolute", right: "-5px", bottom: "-4px", width: "20px", height: "20px", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", boxSizing: "border-box", background: COLORS.paper, boxShadow: `0 0 0 2px ${COLORS.surfaceAlt}` }}>
                          <NavIcon name="bibax" size={13} color={COLORS.amber} />
                        </span>
                      )}
                    </span>
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <span style={{ display: "block", fontSize: "14.5px", fontWeight: 700, overflowWrap: "anywhere" }}>{fullName}</span>
                      {p.username && (
                        <span style={{ display: "block", fontSize: "12px", color: COLORS.inkSoft, overflowWrap: "anywhere" }}>
                          <span style={{ color: COLORS.amber }}>@</span>
                          {p.username}
                        </span>
                      )}
                    </span>
                    {p.isMe && <span style={pillStyle}>Toi</span>}
                    {p.level === null ? (
                      <span role="img" aria-label="Sans réponse" data-participant-pending style={{ display: "flex", flexShrink: 0 }}>
                        <NavIcon name="clock" size={22} color={`${COLORS.inkSoft}99`} />
                      </span>
                    ) : (
                      <span role="img" aria-label={participationLabel(p.level)} style={{ display: "flex", flexShrink: 0 }}>
                        <NavIcon name={p.level === 2 ? "flame" : p.level === 1 ? "bell" : "peace"} size={22} color={p.level === 2 ? PARTICIPATION_COLORS.going : p.level === 1 ? PARTICIPATION_COLORS.remind : PARTICIPATION_COLORS.out} />
                      </span>
                    )}
                    {/* Les verres restent alignés d'une ligne à l'autre : une ligne sans flèche garde sa place. */}
                    {tappable ? <NavIcon name="chevron-right" size={14} color={COLORS.inkSoft} /> : onOpenProfile ? <span aria-hidden style={{ width: "14px", flexShrink: 0 }} /> : null}
                  </>
                );
                // La croix de retrait est à côté de la ligne (jamais dedans : un bouton ne se met pas dans un bouton) ; la catégorie garde sa barre au-dessus de la ligne entière.
                const removable = canRemove && !p.isMe;
                const innerStyle = removable ? { ...rowStyle, borderTop: "none", flex: 1, minWidth: 0, paddingRight: "4px" } : rowStyle;
                const row = tappable ? (
                  <button
                    key={p.userId}
                    type="button"
                    data-participant={p.userId}
                    data-participant-level={p.level}
                    data-participant-open
                    onClick={() => openProfile(p)}
                    style={{ border: "none", ...innerStyle, ...(removable ? {} : { width: "100%" }), boxSizing: "border-box", background: "none", textAlign: "left", color: "inherit", fontFamily: "inherit", cursor: "pointer", opacity: openingId === p.userId ? 0.6 : 1 }}
                  >
                    {content}
                  </button>
                ) : (
                  <div key={p.userId} data-participant={p.userId} data-participant-level={p.level} style={innerStyle}>
                    {content}
                  </div>
                );
                return removable ? (
                  <div key={p.userId} data-participant-row={p.userId} style={{ display: "flex", alignItems: "center", borderTop: newCategory ? CATEGORY_BAR : "none" }}>
                    {row}
                    <button
                      type="button"
                      data-participant-remove={p.userId}
                      title="Retirer de l'événement"
                      aria-label={`Retirer ${p.name || "cette personne"} de l'événement`}
                      disabled={removingId === p.userId}
                      onClick={() => removeInvitee(p)}
                      style={{ flexShrink: 0, background: "none", border: "none", cursor: "pointer", padding: "12px 12px 12px 8px", display: "flex", alignItems: "center", opacity: removingId === p.userId ? 0.5 : 1 }}
                    >
                      <NavIcon name="x" size={16} color={COLORS.inkSoft} />
                    </button>
                  </div>
                ) : (
                  row
                );
              })}
            </div>
          )}
          {more && (
            <button type="button" onClick={loadMore} disabled={loadingMore} style={{ alignSelf: "center", background: "none", border: "none", color: COLORS.amber, fontWeight: 700, fontSize: "14px", padding: "14px 8px 0", cursor: "pointer" }}>
              {loadingMore ? "Chargement..." : "Voir plus"}
            </button>
          )}
          <PageFooterNav onBack={onClose} />
        </div>
      </div>
    </div>,
    document.body
  );
}

// Le bloc « Invités » de la fiche d'un événement privé, pour son créateur (décidé par Mehdi le 2026-12-25) : le créateur ne répond pas (il est présent d'office), il invite et suit les réponses.
// Un « + » plein ambre à droite du titre ouvre le choix des Bibax ; dessous, les nombres (On Fire !, Rappel, Nope !, sans réponse) et quelques ronds, qui ouvrent la liste des participants.
// Le « + » disparaît quand l'événement est terminé ou annulé. Nombre de personnes invitées = tout sauf l'organisateur, qui compte lui-même dans « On Fire ! ».
const HOST_ERRORS = {
  login: "Connecte-toi pour inviter.",
  missing: "Cet événement n'est plus disponible.",
  ended: "Cet événement est terminé.",
  cancelled: "Cet événement est annulé.",
  limit: `Tu ne peux pas inviter plus de ${PRIVATE_EVENT_MAX_INVITEES} personnes.`,
  failed: "Impossible pour le moment.\nRéessaie dans un instant.",
};
function PrivateEventHost({ event, closed, refreshKey, onOpenParticipants }) {
  const [part, setPart] = useState(null);
  const [preview, setPreview] = useState([]);
  const [picker, setPicker] = useState(null); // null (fermé) ou { exclude: Set, max }
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [pickerError, setPickerError] = useState("");
  const [tick, setTick] = useState(0);
  const live = useRef(true);

  useEffect(() => {
    live.current = true;
    (async () => {
      const p = await loadEventParticipation(event.id);
      if (!live.current) return;
      setPart(p);
      const { participants } = await loadEventParticipants(event.id, { limit: 8 });
      if (live.current) setPreview(participants.filter((x) => x.level >= 1).slice(0, 4));
    })();
    return () => {
      live.current = false;
    };
  }, [event.id, refreshKey, tick]);

  const openPicker = async () => {
    if (busy) return;
    setBusy(true);
    setError("");
    setPickerError("");
    const ids = await loadPrivateEventInviteeIds(event.id);
    if (!live.current) return;
    setBusy(false);
    if (!ids) {
      setError(HOST_ERRORS.failed);
      return;
    }
    // Le créateur est lui-même dans la liste : on ne le compte pas parmi les invités.
    setPicker({ exclude: ids, max: Math.max(0, PRIVATE_EVENT_MAX_INVITEES + 1 - ids.size) });
  };

  // Les Bibax d'abord (un appel), puis chaque BibaClub choisi (un appel par club : le serveur ignore ceux qui sont déjà invités). À la première erreur on s'arrête et on la dit ;
  // ce qui est déjà parti reste invité (réessayer n'invite personne deux fois).
  const invite = async (people, chosenClubs = []) => {
    setBusy(true);
    setPickerError("");
    let failure = null;
    if (people.length > 0) {
      const result = await inviteToPrivateEvent(event.id, people.map((p) => p.userId));
      if (result.error) failure = result.error;
    }
    for (const club of chosenClubs) {
      if (failure) break;
      const result = await inviteClubToPrivateEvent(event.id, club.id);
      if (result.error) failure = result.error;
    }
    if (!live.current) return;
    setBusy(false);
    if (failure) {
      setPickerError(HOST_ERRORS[failure] || HOST_ERRORS.failed);
      setTick((t) => t + 1);
      return;
    }
    setPicker(null);
    setTick((t) => t + 1);
  };

  if (!part) return null;
  const invited = Math.max(0, part.goingCount - 1) + part.maybeCount + (part.outCount || 0) + (part.pendingCount || 0);
  const counts = [
    { key: "going", icon: "flame", color: PARTICIPATION_COLORS.going, label: "On Fire", n: part.goingCount },
    { key: "remind", icon: "bell", color: PARTICIPATION_COLORS.remind, label: "Rappel", n: part.maybeCount },
    { key: "out", icon: "peace", color: PARTICIPATION_COLORS.out, label: "Nope", n: part.outCount || 0 },
    { key: "pending", icon: "clock", color: COLORS.inkSoft, label: "Sans réponse", n: part.pendingCount || 0 },
  ].filter((c) => c.n > 0);
  const total = part.goingCount + part.maybeCount;
  return (
    <>
      <div data-event-host style={{ margin: "0 0 18px", background: EVENT_BLOCK_BG, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "12px", padding: "10px", boxSizing: "border-box" }}>
        <div style={{ margin: "0 2px", display: "flex", alignItems: "center", gap: "6px", fontSize: "14.5px", fontWeight: 700, color: COLORS.ink, minHeight: "30px" }}>
          <NavIcon name="bibax" size={16} color={COLORS.amber} />
          <span style={{ flex: 1 }}>Invités</span>
          {!closed && (
            <button
              type="button"
              data-host-invite
              title="Inviter des Bibax"
              aria-label="Inviter des Bibax"
              disabled={busy}
              onClick={openPicker}
              style={{ width: "30px", height: "30px", padding: 0, borderRadius: "50%", border: "none", background: COLORS.amber, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, opacity: busy ? 0.6 : 1 }}
            >
              <NavIcon name="plus-bold" size={15} color={COLORS.paper} />
            </button>
          )}
        </div>
        {invited === 0 ? (
          <p data-host-empty style={{ margin: "8px 2px 0", fontSize: "12.5px", color: COLORS.inkSoft }}>Personne n'est encore invité.</p>
        ) : (
          <button
            type="button"
            data-host-open
            onClick={onOpenParticipants}
            style={{ width: "100%", display: "flex", alignItems: "center", gap: "10px", background: "none", border: "none", borderTop: `1px solid ${COLORS.paperAlt}`, margin: "10px 0 0", padding: "10px 2px 0", cursor: "pointer", color: COLORS.ink, fontFamily: "inherit", textAlign: "left" }}
          >
            <span data-host-counts aria-label={counts.map((c) => `${c.n} ${c.label}`).join(", ")} style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", flexWrap: "wrap", gap: "6px 12px", fontSize: "12.5px", color: COLORS.inkSoft }}>
              {counts.map((c) => (
                <span key={c.key} data-host-count={c.key} style={{ display: "flex", alignItems: "center", gap: "4px", color: c.color }}>
                  <NavIcon name={c.icon} size={14} color={c.color} />
                  {c.n}
                </span>
              ))}
            </span>
            {preview.length > 0 && (
              <span style={{ display: "flex", alignItems: "center", paddingLeft: `${Math.round(PREVIEW_SIZE / 4)}px` }}>
                {preview.map((p) => (
                  <span key={p.userId} style={{ marginLeft: `-${Math.round(PREVIEW_SIZE / 4)}px`, display: "flex", borderRadius: "50%", boxShadow: `0 0 0 2px ${COLORS.surfaceAlt}` }}>
                    <EntityAvatar photoUrl={p.avatarUrl} photoEmoji={null} size={PREVIEW_SIZE} />
                  </span>
                ))}
                {total > preview.length && (
                  <span style={{ marginLeft: `-${Math.round(PREVIEW_SIZE / 4)}px`, width: `${PREVIEW_SIZE}px`, height: `${PREVIEW_SIZE}px`, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", background: COLORS.paperAlt, boxShadow: `0 0 0 2px ${COLORS.surfaceAlt}`, fontSize: "11px", fontWeight: 700, color: COLORS.ink }}>
                    +{total - preview.length}
                  </span>
                )}
              </span>
            )}
            <NavIcon name="chevron-right" size={14} color={COLORS.inkSoft} />
          </button>
        )}
      </div>
      {error && <p data-host-error style={{ margin: "-10px 0 18px", fontSize: "12.5px", color: COLORS.alert, whiteSpace: "pre-line" }}>{error}</p>}
      {picker && (
        <PrivateEventInvitePicker
          confirmLabel="Inviter"
          excludeIds={picker.exclude}
          maxCount={picker.max}
          busy={busy}
          error={pickerError}
          onClose={() => setPicker(null)}
          onConfirm={invite}
        />
      )}
    </>
  );
}

// La ligne BibaRoom d'un événement privé (décidé par Mehdi le 2026-12-25, SQL 32) : sous le bloc « Invités » (organisateur) ou « Tu en es ?! » (invité), au-dessus de la description.
// Un bouton pleine largeur : « Créer un BibaRoom » (organisateur, pas encore de BibaRoom, « + » vert), « Ouvrir le BibaRoom » (organisateur, ou invité déjà dans le BibaRoom) ou « Rejoindre le BibaRoom »
// (invité « On Fire ! » ou « Rappel » qui n'y est pas encore), chevron gris pour les deux derniers. Un seul BibaRoom par événement, créé par l'organisateur seulement ; le code n'est rendu par le serveur
// qu'à l'organisateur et aux invités « On Fire ! » ou « Rappel ». Disparaît quand l'événement est annulé ou terminé (le BibaRoom lui-même reste). `onCreateRoom(event)` et `onOpenRoom(code)` viennent d'App.jsx
// (sans eux, ou si le code ne peut pas se lire, rien ne s'affiche) ; `myRoomCodes` : les codes des BibaRooms où je suis déjà.
const ROOM_ERRORS = { failed: "Impossible pour le moment.\nRéessaie dans un instant." };
function PrivateEventRoomRow({ event, closed, refreshKey, myRoomCodes = null, onCreateRoom = null, onOpenRoom = null }) {
  const [code, setCode] = useState(undefined); // undefined : lecture en cours ou impossible (aucune ligne) ; null : pas de BibaRoom (ou pas le droit de le voir)
  const [busy, setBusy] = useState(false);
  const live = useRef(true);
  useEffect(() => {
    live.current = true;
    if (closed) {
      setCode(null);
    } else {
      loadPrivateEventRoomCode(event.id).then(({ code: c, failed }) => {
        if (live.current) setCode(failed ? undefined : c);
      });
    }
    return () => {
      live.current = false;
    };
  }, [event.id, closed, refreshKey]);
  if (closed || code === undefined) return null;
  const creating = !code;
  if (creating ? !event.isMine || !onCreateRoom : !onOpenRoom) return null;
  const inRoom = !creating && (myRoomCodes || []).includes(code);
  const verb = creating ? "Créer un" : event.isMine || inRoom ? "Ouvrir le" : "Rejoindre le";
  const go = async () => {
    if (busy) return;
    setBusy(true);
    try {
      if (creating) await onCreateRoom(event);
      else await onOpenRoom(code);
    } catch (e) {
      if (live.current) notify(e && e.message ? e.message : ROOM_ERRORS.failed, "error");
    }
    if (live.current) setBusy(false);
  };
  return (
    <button
      type="button"
      data-event-room={creating ? "create" : inRoom || event.isMine ? "open" : "join"}
      disabled={busy}
      onClick={go}
      style={{ width: "100%", boxSizing: "border-box", display: "flex", alignItems: "center", gap: "10px", margin: "0 0 18px", padding: "12px 14px", background: COLORS.surfaceAlt, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "10px", cursor: "pointer", color: COLORS.ink, fontFamily: "inherit", fontWeight: 700, fontSize: "14px", textAlign: "left", opacity: busy ? 0.6 : 1 }}
    >
      <span style={{ flex: 1, minWidth: 0 }}>
        {verb} Biba<span style={{ color: COLORS.amber }}>Room</span>
      </span>
      <NavIcon name={creating ? "plus" : "chevron-right"} size={creating ? 18 : 14} color={creating ? COLORS.amber : COLORS.inkSoft} />
    </button>
  );
}

// Image de l'événement (1200 × 400, facultative) : bandeau 3:1 en haut de la fiche. La place est réservée avant le chargement ; si l'image ne se charge pas, le bandeau disparaît.
function EventImage({ url }) {
  const [failed, setFailed] = useState(false);
  if (!url || failed) return null;
  return (
    <div data-event-image style={{ width: "100%", aspectRatio: "3 / 1", margin: "4px 0 12px", borderRadius: "12px", overflow: "hidden", background: COLORS.surfaceAlt }}>
      <img src={url} alt="" onError={() => setFailed(true)} style={{ display: "block", width: "100%", height: "100%", objectFit: "cover" }} />
    </div>
  );
}

// Le crayon et la croix de l'organisateur : deux petites icônes grises seules, en bas de la fiche, à droite, à la place des trois points que voient les invités (décidé par Mehdi le 2026-12-27 : posés sur l'image, ils donnaient l'impression de ne modifier ou supprimer que l'image ; « 1 - B, mais essaye de les mettre en bas de page »). Avant : sur la ligne du titre (ils le coupaient trop vite), puis sur l'image le 2026-12-25.
const MANAGE_BUTTON_STYLE = { background: "none", border: "none", cursor: "pointer", padding: "6px", display: "flex", alignItems: "center" };

// La bande 3:1 d'un événement privé (décidé par Mehdi le 2026-12-24 : un événement public sans image n'affiche rien, mais une fiche privée aurait l'air nue) : toujours là, composée dans l'ordre
// (1) de l'image de l'événement, sinon (2) de la photo de couverture du Lieu choisi, sinon (3) d'un dégradé sobre pris dans une petite palette (toujours le même pour un même événement) avec un cadenas en filigrane.
function PrivateEventBand({ event }) {
  const [imageFailed, setImageFailed] = useState(false);
  const [coverFailed, setCoverFailed] = useState(false);
  const cover = event.venue && event.venue.coverPhotoUrl;
  const photo = event.imageUrl && !imageFailed ? event.imageUrl : cover && !coverFailed ? cover : null;
  const band = privateEventBand(event.id);
  return (
    <div data-private-band={photo ? "photo" : "color"} style={{ position: "relative", width: "100%", aspectRatio: "3 / 1", margin: "4px 0 12px", borderRadius: "12px", overflow: "hidden", background: `linear-gradient(135deg, ${band.from}, ${band.to})` }}>
      {photo ? (
        <img src={photo} alt="" onError={() => (event.imageUrl && !imageFailed ? setImageFailed(true) : setCoverFailed(true))} style={{ display: "block", width: "100%", height: "100%", objectFit: "cover" }} />
      ) : (
        <span style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", opacity: 0.16 }}>
          <NavIcon name="lock" size={64} color={COLORS.chalkWhite} />
        </span>
      )}
    </div>
  );
}

// Le compte à rebours de la fiche (demandé par Mehdi le 2027-01-01). Le temps restant se relit sur l'horloge chaque seconde (pas de dérive) ; à zéro, la fiche passe à « En cours » (`onReached`).
// Seul le petit bloc qui l'affiche se redessine chaque seconde.
function useCountdown(startsAt, onReached) {
  const startMs = startsAt.getTime();
  const [left, setLeft] = useState(() => startMs - Date.now());
  useEffect(() => {
    const tick = () => {
      const remaining = startMs - Date.now();
      setLeft(remaining);
      if (remaining <= 0) onReached();
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [startMs]);
  return left;
}
// Une ligne de plus dans le cadre de la date (choisi par Mehdi le 2027-01-01 parmi une pastille, un bloc à part et cette ligne), sous un trait fin : une colonne par unité,
// le chiffre en vert fluo et l'unité en petit gris dessous (tout en vert fluo se lisait mal). Entre les colonnes (demandé par Mehdi le même jour) : un « - » entre les semaines et les jours,
// une barre verticale entre les jours et les heures (20 px de large : plus d'espace des deux côtés, demandé à 22:48 pour aérer ; l'espace est le même des deux côtés des colonnes, le mot « Jour » plus étroit que sa colonne de 32 px laisse jusqu'à 4 px de plus à gauche), des « : » entre les heures, les minutes et les secondes. Pas de mot « Dans » (supprimé à sa demande).
// Centrée dans le cadre (choisi par Mehdi le 2027-01-01 parmi centrée et à gauche ; décalée de 32 px comme le texte des lignes du dessus, elle lui paraissait « bizarre »).
// Pas d'icône : aucune ne convient, on n'en invente pas.
const COUNTDOWN_SEPARATORS = { "sem>j": "-", "j>h": "bar", "h>min": ":", "min>s": ":" };
// Le mot écrit sous le chiffre (demandé par Mehdi le 2027-01-01, 22:27) : « Sem. », « Jours », « Heures », « Min. », « Sec. » (la clé est celle de `countdownParts`) ;
// au singulier quand le chiffre est 0 ou 1 : « 0 Jour », « 1 Heure » (oui de Mehdi à 22:31, puis 22:48 : « On avait dit qu'on mettait au singulier » devant « 0 Jours » et « 00 Heures » ; « Sem. », « Min. » et « Sec. » ne changent pas).
const COUNTDOWN_LABELS = { sem: "Sem.", j: "Jours", h: "Heures", min: "Min.", s: "Sec." };
const COUNTDOWN_LABELS_ONE = { j: "Jour", h: "Heure" };
const countdownLabel = (part) => (part.value <= 1 && COUNTDOWN_LABELS_ONE[part.unit]) || COUNTDOWN_LABELS[part.unit];
// Le chiffre sur deux chiffres (demandé par Mehdi à 22:31 : « 04 : 08 : 59 ») pour les heures, les minutes et les secondes ; les jours et les semaines restent sur un chiffre sous 10 (22:31 et 22:42).
const countdownNumber = (part) => (part.unit === "j" || part.unit === "sem" ? String(part.value) : String(part.value).padStart(2, "0"));
function EventCountdown({ startsAt, onReached }) {
  const left = useCountdown(startsAt, onReached);
  const parts = countdownParts(left);
  const numberStyle = { fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "19px", lineHeight: 1.1 };
  return (
    <div data-event-countdown style={{ display: "flex", alignItems: "center", justifyContent: "center", paddingTop: "8px", borderTop: `1px solid ${COLORS.paperAlt}`, fontVariantNumeric: "tabular-nums" }}>
      <span style={{ display: "flex" }}>
        {parts.map((part, index) => {
          const separator = index > 0 ? COUNTDOWN_SEPARATORS[`${parts[index - 1].unit}>${part.unit}`] : null;
          return (
            <React.Fragment key={part.unit}>
              {separator === "bar" && (
                <span data-event-countdown-separator="bar" style={{ width: "20px", flexShrink: 0, display: "flex", justifyContent: "center", padding: "2px 0" }}>
                  <span style={{ width: "1px", background: COLORS.inkSoft }} />
                </span>
              )}
              {separator && separator !== "bar" && (
                <span data-event-countdown-separator="text" style={{ ...numberStyle, width: "8px", textAlign: "center", color: COLORS.inkSoft, flexShrink: 0 }}>{separator}</span>
              )}
              <span data-event-countdown-unit={part.unit} style={{ display: "flex", flexDirection: "column", alignItems: "center", minWidth: "32px", flexShrink: 0 }}>
                <span style={{ ...numberStyle, color: COLORS.amber }}>{countdownNumber(part)}</span>
                <span style={{ fontSize: "11px", color: COLORS.inkSoft }}>{countdownLabel(part)}</span>
              </span>
            </React.Fragment>
          );
        })}
      </span>
    </div>
  );
}

// `onOpenProfile(code)` (facultatif) : ouvre le profil d'un participant ; sans lui, les lignes de la liste des participants ne sont pas cliquables.
// `participantsOpenAtStart` : la liste des participants est déjà ouverte (retour d'un profil).
// `onEventChange()` (facultatif) : l'organisateur vient de modifier ou d'annuler son événement privé ; l'écran qui a ouvert la fiche relit l'événement (et sa liste).
// `myRoomCodes`, `onCreateRoom(event)`, `onOpenRoom(code)` (facultatifs) : la ligne BibaRoom d'un événement privé (voir PrivateEventRoomRow) ; sans eux, pas de ligne.
export function EventDetailOverlay({ event, categoryList, now, onClose, onOpenVenue, onOpenProfile = null, participantsOpenAtStart = false, onEventChange = null, myRoomCodes = null, onCreateRoom = null, onOpenRoom = null }) {
  const [participantsOpen, setParticipantsOpen] = useState(participantsOpenAtStart);
  const [answerTick, setAnswerTick] = useState(0);
  // L'organisateur d'un événement privé encore actif : un petit crayon (modifier) et une petite croix (annuler, avec la fenêtre de confirmation) en bas de la fiche, à droite, à la place des trois points (décidé par Mehdi le 2026-12-25, SQL 26 ; sur la bande de l'image le 2026-12-25, puis en bas de la fiche le 2026-12-27).
  const [editing, setEditing] = useState(false);
  const [cancelBusy, setCancelBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  // L'état de l'événement masqué (SQL 34 et 36), lu seulement pour son organisateur : la raison donnée par la modération, « une modification attend la modération », « annulé par moi ».
  const [hiddenInfo, setHiddenInfo] = useState(null);
  const [infoTick, setInfoTick] = useState(0);
  const [participationTick, setParticipationTick] = useState(0);
  // Signaler l'événement (décidé par Mehdi le 2026-12-22) : trois points en bas de la fiche → menu du bas → fenêtre commune des signalements. Seulement pour un compte connecté (code Bibro).
  const { myBibroCode } = useContext(ProfileNavContext);
  const [menuOpen, setMenuOpen] = useState(false);
  const [reporting, setReporting] = useState(false);
  // « Ajouter à mon agenda » : le « + » de la ligne de date télécharge le fichier .ics ; pendant deux secondes et demie il devient un ✓ (pas de message, l'appareil propose déjà d'ouvrir le fichier).
  const [addedToCalendar, setAddedToCalendar] = useState(false);
  useEffect(() => {
    if (!addedToCalendar) return undefined;
    const timer = setTimeout(() => setAddedToCalendar(false), 2500);
    return () => clearTimeout(timer);
  }, [addedToCalendar]);
  const cancelled = event.isPrivate && event.status === "cancelled";
  // Masqué par la modération (SQL 33) : l'organisateur le voit encore, sans inviter ni créer de BibaRoom ; seule la modération peut le rétablir.
  // Il peut en revanche le corriger (crayon) ou l'annuler (croix) tant que l'événement n'est pas terminé (SQL 36, décidé par Mehdi le 2026-12-27) : il reste masqué, la modification est envoyée à la modération, qui le rétablit ou le garde masqué.
  const hidden = event.isPrivate && event.status === "hidden";
  // `reached` : le compte à rebours de la fiche vient d'arriver à zéro (l'horloge de la liste, elle, ne bouge pas tant qu'on ne la recharge pas).
  const [reached, setReached] = useState(false);
  // Ma réponse à l'événement (null tant qu'elle n'est pas lue) : le compte à rebours n'est montré que si je suis « On Fire ! » (demandé par Mehdi le 2027-01-01, 22:22).
  // Exception : l'organisateur d'un événement privé n'a pas de réponse à donner (sa fiche montre le bloc « Invités » à la place), le compte à rebours lui est montré sans condition (Mehdi, 2027-01-02, 03:47 : « 1 - oui »).
  const [myLevel, setMyLevel] = useState(null);
  const started = (event.startsAt <= now || reached) && !cancelled && !hidden;
  const eventEnded = (event.endsAt || new Date(event.startsAt.getTime() + 6 * 60 * 60 * 1000)) <= now;
  const countingDown = !started && !cancelled && !hidden && !eventEnded && ((event.isPrivate && event.isMine) || myLevel === GOING_LEVEL);
  const canManage = event.isPrivate && event.isMine && !cancelled && !hidden && !eventEnded;
  const infoWanted = hidden && event.isMine;
  useEffect(() => {
    if (!infoWanted) {
      setHiddenInfo(null);
      return undefined;
    }
    let alive = true;
    loadPrivateEventHiddenInfo(event.id).then((info) => { if (alive) setHiddenInfo(info); });
    return () => { alive = false; };
  }, [infoWanted, event.id, infoTick]);
  const hiddenWasCancelled = Boolean(hidden && hiddenInfo && hiddenInfo.wasCancelled);
  // Le crayon et la croix : l'événement actif, ou masqué et pas annulé pendant le masquage. `canManage` (retirer un invité) reste réservé à l'événement actif.
  const canEdit = canManage || (infoWanted && hiddenInfo && hiddenInfo.available && !hiddenWasCancelled && !eventEnded);
  const cancelEvent = async () => {
    if (cancelBusy) return;
    setActionError("");
    const ok = await askConfirm({
      title: "Annuler cet événement ?",
      message: hidden ? (
        <>
          Il est masqué par la modération : personne n'est prévenu.
          <br />
          S'il est un jour rétabli, il apparaîtra comme annulé.
        </>
      ) : (
        <>
          Les invités seront prévenus dans leurs notifications.
          <br />
          L'événement reste visible, marqué « Annulé ».
        </>
      ),
      confirmLabel: "Annuler l'événement",
      cancelLabel: "Garder l'événement",
      danger: true,
    });
    if (!ok) return;
    setCancelBusy(true);
    const result = await cancelPrivateEvent(event.id);
    setCancelBusy(false);
    if (result.error) {
      setActionError(HOST_ERRORS[result.error] || HOST_ERRORS.failed);
      return;
    }
    setInfoTick((n) => n + 1);
    if (onEventChange) onEventChange();
  };
  const categoryNames = eventCategoryNames(event, categoryList);
  const venue = event.venue;
  const address = [venueStreetLine(venue), venuePostalCityLine(venue)].filter(Boolean).join("\n");
  // Sans nom, la commune sert de titre : on ne la répète pas dans l'adresse tant qu'il n'y a ni rue ni code postal.
  const placeAddress = venue.isPlace ? [venueStreetLine(venue), venue.name || venue.streetName || venue.postalCode ? venuePostalCityLine(venue) : ""].filter(Boolean).join("\n") : "";
  const lower = (text) => text.charAt(0).toLowerCase() + text.slice(1);
  // Événement privé qui finit un autre jour (décidé par Mehdi le 2026-12-25) : deux lignes, « Du vendredi 1 janvier à 20:00 » puis « Au samedi 2 janvier à 15:00 ».
  const twoDates = event.isPrivate && endsOnAnotherDay(event);
  const timeLine = twoDates ? `Au ${lower(formatDayLong(event.endsAt))} à ${formatTime(event.endsAt)}` : !hasEndHour(event) ? fromTimeText(event) : `De ${formatTime(event.startsAt)} à ${formatTime(event.endsAt)}`;
  const dayLine = twoDates ? `Du ${lower(formatDayLong(event.startsAt))} à ${formatTime(event.startsAt)}` : isMultiDay(event) ? `Du ${lower(formatDayLong(event.startsAt))} au ${lower(formatDayLong(lastDayOf(event)))}` : formatDayLong(event.startsAt);
  const infoRow = (icon, children, action = null, last = false) => (
    <div style={{ display: "flex", alignItems: "flex-start", gap: "10px", marginBottom: last ? 0 : "8px", fontSize: "14px", color: COLORS.ink }}>
      <span style={{ width: "22px", display: "flex", justifyContent: "center", paddingTop: "1px", flexShrink: 0 }}>
        <NavIcon name={icon} size={18} color={COLORS.amber} />
      </span>
      <span style={{ minWidth: 0, flex: action ? 1 : undefined }}>{children}</span>
      {action}
    </div>
  );
  // Le rond du lieu est plus grand que sa place (44 px) : il déborde de 4 px en haut et en bas et de 6 px à gauche, donc le cadre garde sa taille.
  const bigVenueAvatar = (node) => (
    <span style={{ flexShrink: 0, width: "44px", height: "44px", position: "relative" }}>
      <span style={{ position: "absolute", top: "-4px", left: "-6px", display: "flex" }}>{node}</span>
    </span>
  );
  const addToCalendarButton = (
    <button
      type="button"
      data-event-add-calendar
      title="Ajouter à mon agenda"
      aria-label="Ajouter à mon agenda"
      onClick={() => { if (downloadEventIcs(event)) setAddedToCalendar(true); }}
      style={{ flexShrink: 0, width: "26px", height: "26px", margin: "-3px 0 -3px", padding: 0, borderRadius: "50%", border: `1.5px solid ${COLORS.amber}`, background: "none", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}
    >
      <NavIcon name={addedToCalendar ? "check" : "plus"} size={13} color={COLORS.amber} />
    </button>
  );
  return createPortal(
    <div
      role="dialog"
      aria-label={event.title}
      data-event-detail={event.id}
      onClick={(e) => e.stopPropagation()}
      style={{ position: "fixed", inset: 0, zIndex: 3000, background: COLORS.paper, color: COLORS.ink, overflowY: "auto", overscrollBehavior: "contain", display: "flex", justifyContent: "center", fontFamily: "'Work Sans', sans-serif" }}
    >
      <div style={{ width: "100%", maxWidth: "480px", minHeight: "100%", display: "flex", flexDirection: "column", paddingTop: "env(safe-area-inset-top, 0px)" }}>
        <div style={{ padding: "8px 20px 28px", display: "flex", flexDirection: "column", flex: 1 }}>
          <PageHeader onBack={onClose} />
          {event.isPrivate ? (
            <PrivateEventBand
              key={`${event.id}|${event.imageUrl || ""}`}
              event={event}
            />
          ) : <EventImage key={event.imageUrl || ""} url={event.imageUrl} />}
          <div style={{ margin: "4px 0 16px" }}>
            <div style={{ display: "flex", alignItems: "flex-start", gap: "4px" }}>
              <h1 style={{ flex: 1, minWidth: 0, display: event.isPrivate ? "flex" : "block", alignItems: "flex-start", gap: "8px", fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "22px", lineHeight: 1.15, margin: 0, overflowWrap: "anywhere" }}>
                {event.isPrivate && (
                  <span data-event-lock style={{ display: "flex", paddingTop: "2px", flexShrink: 0 }}>
                    <NavIcon name="lock" size={19} color={COLORS.inkSoft} />
                  </span>
                )}
                <span style={{ minWidth: 0 }}>{event.title}</span>
              </h1>
            </div>
            {actionError && <p data-event-action-error style={{ margin: "8px 0 0", fontSize: "12.5px", color: COLORS.alert, whiteSpace: "pre-line" }}>{actionError}</p>}
            {(categoryNames.length > 0 || started || cancelled || hidden) && (
              <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", marginTop: "8px" }}>
                {categoryNames.map((name) => (
                  <span key={name} style={{ background: COLORS.paperAlt, borderRadius: "999px", padding: "0.3em 0.8em", fontSize: "11px", fontWeight: 700, color: COLORS.ink }}>{name}</span>
                ))}
                {started && <span style={{ background: COLORS.amber, borderRadius: "999px", padding: "0.3em 0.8em", fontSize: "11px", fontWeight: 700, color: COLORS.paper }}>En cours</span>}
                                {cancelled && <span data-event-cancelled style={{ background: COLORS.pinkFluo, borderRadius: "999px", padding: "0.3em 0.8em", fontSize: "11px", fontWeight: 700, color: "#fff" }}>Annulé</span>}
                {hidden && <span data-event-hidden style={{ background: COLORS.pinkFluo, borderRadius: "999px", padding: "0.3em 0.8em", fontSize: "11px", fontWeight: 700, color: "#fff" }}>Masqué par la modération</span>}
                {hiddenWasCancelled && <span data-event-cancelled style={{ background: COLORS.pinkFluo, borderRadius: "999px", padding: "0.3em 0.8em", fontSize: "11px", fontWeight: 700, color: "#fff" }}>Annulé</span>}
              </div>
            )}
            {hidden && event.isMine && hiddenInfo && hiddenInfo.reason && (
              <p data-event-hidden-reason style={{ margin: "8px 0 0", fontSize: "13px", lineHeight: 1.35, color: COLORS.pinkFluo, overflowWrap: "anywhere" }}>
                Raison : {hiddenInfo.reason}
              </p>
            )}
            {hidden && event.isMine && hiddenInfo && hiddenInfo.reviewPending && (
              <p data-event-review-pending style={{ margin: "8px 0 0", fontSize: "13px", lineHeight: 1.35, color: COLORS.inkSoft }}>
                Modification envoyée à la modération
              </p>
            )}
            {/* L'organisateur, seulement quand ce n'est pas le lieu (le bloc du lieu est juste en dessous) : texte libre encodé dans la gestion (SQL 17). */}
            {event.organizer && (
              <p data-event-organizer style={{ margin: "8px 0 0", fontSize: "13px", lineHeight: 1.35, color: COLORS.inkSoft, overflowWrap: "anywhere" }}>
                Organisé par <span style={{ color: COLORS.ink, fontWeight: 700 }}>{event.organizer}</span>
              </p>
            )}
          </div>

          {/* Sans bloc « lieu » juste dessous (un événement privé sans lieu), on garde le même écart avec ce qui suit. */}
          <div data-event-when style={{ background: EVENT_BLOCK_BG, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "12px", padding: "10px 12px", boxSizing: "border-box", marginBottom: venue.isPlace && !(venue.name || venue.city || placeAddress) ? "10px" : 0 }}>
            {/* Un événement annulé ne s'ajoute plus à l'agenda. */}
            {infoRow("calendar", dayLine, cancelled || hidden ? null : addToCalendarButton, hasNoHours(event) && !countingDown)}
            {/* Sans heure : seulement la date, pas de ligne d'heure. */}
            {!hasNoHours(event) && infoRow("clock", timeLine, null, !countingDown)}
            {/* Le compte à rebours, tant que l'événement n'a pas commencé (ni annulé, ni masqué, ni terminé), et seulement si je suis « On Fire ! » (Mehdi, 2027-01-01, 22:22). */}
            {countingDown && <EventCountdown startsAt={event.startsAt} onReached={() => setReached(true)} />}
          </div>

          {/* Un lieu de BibAtlas ouvre sa fiche ; un « autre endroit » (nom, commune, adresse) n'en a pas : même cadre, sans flèche ni clic. */}
          {venue.isPlace && !(venue.name || venue.city || placeAddress) ? null : venue.isPlace ? (
            <div data-event-place style={{ display: "flex", alignItems: "center", gap: "12px", width: "100%", margin: "10px 0", background: EVENT_BLOCK_BG, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "12px", padding: "10px 12px", boxSizing: "border-box", color: COLORS.ink }}>
              {bigVenueAvatar(<SalonAvatar event={{ venueId: "@event" }} venue={null} size={VENUE_AVATAR_SIZE} />)}
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: "block", fontSize: "14.5px", fontWeight: 700 }}>{venue.name || venue.city}</span>
                {placeAddress && <span style={{ display: "block", fontSize: "12px", color: COLORS.inkSoft, whiteSpace: "pre-line" }}>{placeAddress}</span>}
                {event.distanceMeters != null && <span style={{ display: "block", fontSize: "12px", color: COLORS.inkSoft, marginTop: "1px" }}>À {formatDistance(event.distanceMeters)}</span>}
              </span>
            </div>
          ) : (
            <button
              type="button"
              data-event-venue={venue.id}
              onClick={() => onOpenVenue(venue.id)}
              style={{ display: "flex", alignItems: "center", gap: "12px", width: "100%", margin: "10px 0", background: EVENT_BLOCK_BG, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "12px", padding: "10px 12px", textAlign: "left", cursor: "pointer", color: COLORS.ink }}
            >
              {bigVenueAvatar(<EntityAvatar photoUrl={venue.profilePhotoUrl} photoEmoji={venue.avatarEmoji} size={VENUE_AVATAR_SIZE} />)}
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: "block", fontSize: "14.5px", fontWeight: 700 }}>{venue.name}</span>
                {address && <span style={{ display: "block", fontSize: "12px", color: COLORS.inkSoft, whiteSpace: "pre-line" }}>{address}</span>}
                {event.distanceMeters != null && <span style={{ display: "block", fontSize: "12px", color: COLORS.inkSoft, marginTop: "1px" }}>À {formatDistance(event.distanceMeters)}</span>}
              </span>
              <NavIcon name="chevron-right" size={14} color={COLORS.inkSoft} />
            </button>
          )}

          {/* Événement privé : l'organisateur invite et suit les réponses (bloc « Invités ») ; un invité répond comme sur un événement public (SQL 24). */}
          {event.isPrivate && event.isMine ? (
            <PrivateEventHost event={event} closed={cancelled || hidden || eventEnded} refreshKey={participationTick} onOpenParticipants={() => setParticipantsOpen(true)} />
          ) : cancelled ? null : (
            <EventParticipation event={event} refreshKey={participationTick} onOpenParticipants={() => setParticipantsOpen(true)} onAnswered={event.isPrivate ? () => setAnswerTick((t) => t + 1) : null} onLevel={setMyLevel} />
          )}

          {event.isPrivate && (
            <PrivateEventRoomRow event={event} closed={cancelled || hidden || eventEnded} refreshKey={participationTick + answerTick} myRoomCodes={myRoomCodes} onCreateRoom={onCreateRoom} onOpenRoom={onOpenRoom} />
          )}

          {event.description && <p style={{ margin: "0 0 18px", fontSize: "14px", lineHeight: 1.5, whiteSpace: "pre-line", overflowWrap: "anywhere" }}>{event.description}</p>}

          {event.linkUrl && (
            <a
              href={event.linkUrl}
              target="_blank"
              rel="noopener noreferrer"
              style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "8px", background: COLORS.surfaceAlt, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "10px", padding: "12px 16px", fontWeight: 700, fontSize: "14.5px", color: COLORS.ink, textDecoration: "none" }}
            >
              <NavIcon name="link" size={16} color={COLORS.amber} />
              Plus d'infos
            </a>
          )}
          {/* Le crayon et la croix de l'organisateur, au même endroit que les trois points des invités (qu'il ne voit jamais). */}
          {canEdit && (
            <div data-event-manage style={{ display: "flex", justifyContent: "flex-end", gap: "6px", marginTop: "14px" }}>
              <button type="button" data-event-edit title="Modifier l'événement" aria-label="Modifier l'événement" onClick={() => setEditing(true)} style={MANAGE_BUTTON_STYLE}>
                <NavIcon name="pencil" size={22} color={COLORS.inkSoft} />
              </button>
              <button type="button" data-event-cancel title="Annuler l'événement" aria-label="Annuler l'événement" disabled={cancelBusy} onClick={cancelEvent} style={{ ...MANAGE_BUTTON_STYLE, opacity: cancelBusy ? 0.5 : 1 }}>
                <NavIcon name="x" size={22} color={COLORS.inkSoft} />
              </button>
            </div>
          )}
          {/* Les trois points : tout événement public ; un événement privé seulement pour ses invités, jamais pour son organisateur (SQL 33, décidé par Mehdi le 2026-12-26). */}
          {myBibroCode && !event.isMine && (
            <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "14px" }}>
              <button type="button" data-event-menu title="Plus d'options" aria-label="Plus d'options" onClick={() => setMenuOpen(true)} style={{ background: "none", border: "none", cursor: "pointer", padding: "6px", display: "flex", alignItems: "center" }}>
                <NavIcon name="dots" size={26} color={COLORS.inkSoft} />
              </button>
            </div>
          )}
          <PageFooterNav onBack={onClose} />
        </div>
      </div>
      {menuOpen && (
        <div onClick={() => setMenuOpen(false)} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.55)", display: "flex", alignItems: "flex-end", justifyContent: "center", zIndex: 1000 }}>
          <div onClick={(e) => e.stopPropagation()} style={{ background: COLORS.surface, borderRadius: "20px 20px 0 0", padding: "10px 16px calc(28px + env(safe-area-inset-bottom, 0px))", width: "100%", maxWidth: "480px" }}>
            <div style={{ width: "36px", height: "4px", borderRadius: "2px", background: COLORS.paperAlt, margin: "0 auto 16px" }} />
            <button
              type="button"
              data-event-report
              onClick={() => { setMenuOpen(false); setReporting(true); }}
              style={{ width: "100%", display: "flex", alignItems: "center", gap: "12px", background: "none", border: "none", padding: "14px 6px", fontSize: "15px", fontWeight: 600, color: COLORS.ink, cursor: "pointer", textAlign: "left", fontFamily: "inherit" }}
            >
              <ReportIcon />
              Signaler cet événement
            </button>
          </div>
        </div>
      )}
      {reporting && <ReportModal entityType={event.isPrivate ? "private_event" : "event"} entityId={event.id} myBibroCode={myBibroCode} onClose={() => setReporting(false)} />}
      {participantsOpen && <EventParticipantsOverlay event={event} onOpenProfile={onOpenProfile} canRemove={canManage} onClose={() => { setParticipantsOpen(false); setParticipationTick((t) => t + 1); }} />}
      {editing && (
        <PrivateEventForm
          event={event}
          onClose={() => setEditing(false)}
          onSaved={({ imageFailed = false } = {}) => {
            setEditing(false);
            setInfoTick((n) => n + 1);
            if (onEventChange) onEventChange();
            // Les modifications sont enregistrées, seul le changement d'image a échoué : on le dit, et on peut réessayer avec le crayon.
            if (imageFailed) notify("Les modifications sont enregistrées mais l'image n'a pas pu l'être.\nTu peux réessayer avec le crayon.");
          }}
        />
      )}
    </div>,
    document.body
  );
}

export function BibaCalScreen({ onBack, onOpenVenue: onOpenVenueProp, onOpenBibaxProfile: onOpenBibaxProfileProp = null, openEventId = null, onOpenEventHandled = null, defaultView = CAL_DEFAULT_VIEW, defaultRadiusKm = CAL_RADIUS.default, rememberRadius = false, rememberView = false, onRememberRadius = null, onRememberView = null, onMapViewChange = null, myRoomCodes = null, onCreateRoom = null, onOpenRoom = null, mainScrollRef }) {
  const { restored, save, open } = useListReturn("bibaCal", mainScrollRef);
  const onOpenVenue = open(onOpenVenueProp);
  const onOpenBibaxProfile = onOpenBibaxProfileProp ? open(onOpenBibaxProfileProp) : null;
  const geo = useGeolocation();

  // `origin` : le point de départ { lat, lng, label } (label = la commune choisie, vide pour la position de l'appareil).
  const [origin, setOrigin] = useState(restored ? restored.origin : null);
  // Le rayon de départ : le réglage du compte (Paramètres > Fonctionnalités > BibaCal > Rayon par défaut) ; le curseur de l'écran ne change que cette visite.
  const [radiusKm, setRadiusKm] = useState(restored ? restored.radiusKm : normalizeCalRadius(defaultRadiusKm));
  const radiusTouched = useRef(!!restored);
  useEffect(() => {
    if (!radiusTouched.current) setRadiusKm(normalizeCalRadius(defaultRadiusKm));
  }, [defaultRadiusKm]);
  const [category, setCategory] = useState(restored ? restored.category : "all");
  // La période de la carte (« Tout », « Aujourd'hui », « Ce weekend », « 7 prochains jours » ; décidé par Mehdi le 2026-12-24) : elle ne filtre que la carte, jamais la liste ; gardée au retour d'une fiche.
  const [period, setPeriod] = useState(restored && restored.period ? normalizeCalPeriod(restored.period) : CAL_PERIOD_DEFAULT);
  // La vue : la liste ou la carte (décidé par Mehdi le 2026-12-24). Au départ : le réglage du compte (Paramètres > Fonctionnalités > BibaCal > Affichage par défaut) ;
  // au retour d'un lieu ou d'un profil : la vue où l'on était. La bascule de l'écran ne change que cette visite, jamais le réglage.
  const [view, setView] = useState(restored && restored.view ? restored.view : normalizeCalView(defaultView));
  const viewTouched = useRef(!!(restored && restored.view));
  // En vue Carte, la barre d'accès rapide du bas disparaît (décidé par Mehdi le 2026-12-24) : on le signale à l'application, et on remet « faux » en quittant l'écran.
  useEffect(() => {
    if (!onMapViewChange) return undefined;
    onMapViewChange(view === "map");
    return () => onMapViewChange(false);
  }, [view, onMapViewChange]);
  // Le profil peut arriver après l'écran (ouverture depuis une notification) : tant que la bascule n'a pas servi, on suit le réglage.
  useEffect(() => {
    if (!viewTouched.current) setView(normalizeCalView(defaultView));
  }, [defaultView]);
  const [events, setEvents] = useState(restored ? restored.events : null);
  const [categoryList, setCategoryList] = useState(EVENT_CATEGORIES);
  const [loadFailed, setLoadFailed] = useState(false);
  const [retryTick, setRetryTick] = useState(0);
  const [commune, setCommune] = useState(restored ? restored.commune : "");
  const [communeBusy, setCommuneBusy] = useState(false);
  const [communeError, setCommuneError] = useState(null);
  // Retour d'un profil ouvert depuis la liste des participants : la fiche de l'événement et sa liste de participants se rouvrent (une seule fois ; la fiche se ferme, elle, quand on part vers un lieu).
  const profileReturnEvent = restored && restored.reopenEventId && restored.events ? restored.events.find((e) => e.id === restored.reopenEventId) || null : null;
  const [opened, setOpened] = useState(profileReturnEvent);
  const [reopenParticipants, setReopenParticipants] = useState(!!profileReturnEvent);
  const firstLoad = useRef(true);
  // Mes événements privés (créés par moi ; invitations au SQL 24) : lus sans rayon, indépendamment du point de départ (décidé par Mehdi le 2026-12-24 ; cadrage : docs/BIBACAL-EVENEMENTS-PRIVES.md).
  // Ils s'affichent dans la liste sous « Tout » seulement, jamais sur la carte. Tant que le SQL 23 n'est pas lancé la lecture échoue : la liste n'en parle pas.
  const [privateEvents, setPrivateEvents] = useState(restored && restored.privateEvents ? restored.privateEvents : []);
  const [privateTick, setPrivateTick] = useState(0);
  const [creating, setCreating] = useState(false);
  const { myBibroCode } = useContext(ProfileNavContext);
  useEffect(() => {
    if (!myBibroCode) return undefined;
    let cancelled = false;
    loadMyPrivateEvents().then((res) => {
      if (!cancelled && !res.error) setPrivateEvents(res.events);
    });
    return () => {
      cancelled = true;
    };
  }, [myBibroCode, privateTick]);
  // Retour de l'app au premier plan (téléphone déverrouillé, retour d'une autre app) : la liste des événements privés et la fiche ouverte se relisent,
  // pour qu'un événement masqué, annulé ou modifié entre-temps s'affiche à jour (décidé par Mehdi le 2026-12-27 : avant, il fallait passer par la notification).
  const openedRef = useRef(opened);
  openedRef.current = opened;
  useEffect(() => {
    if (!myBibroCode) return undefined;
    const onVisible = async () => {
      if (document.visibilityState !== "visible") return;
      setPrivateTick((t) => t + 1);
      const current = openedRef.current;
      if (current && current.isPrivate) {
        const fresh = await loadPrivateEventById(current.id);
        if (fresh && openedRef.current && openedRef.current.id === fresh.id) setOpened(fresh);
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [myBibroCode]);
  // Ouverture de la fiche d'un événement privé depuis la liste : l'événement est relu une fois (la liste peut dater).
  const openedPrivateId = opened && opened.isPrivate ? opened.id : null;
  useEffect(() => {
    if (!openedPrivateId) return undefined;
    let cancelled = false;
    loadPrivateEventById(openedPrivateId).then((fresh) => {
      if (!cancelled && fresh) setOpened((prev) => (prev && prev.id === fresh.id ? fresh : prev));
    });
    return () => {
      cancelled = true;
    };
  }, [openedPrivateId]);
  // Arrivée depuis une notification de rappel : la fiche de l'événement s'ouvre toute seule (une fois). Un événement retiré ou illisible le dit, en une ligne.
  useEffect(() => {
    if (!openEventId) return undefined;
    let cancelled = false;
    (openEventId.startsWith("pevent-") ? loadPrivateEventById(openEventId) : loadEventById(openEventId)).then((event) => {
      if (cancelled) return;
      if (event) setOpened(event);
      else notify("Cet événement n'est plus disponible.", "error");
      if (onOpenEventHandled) onOpenEventHandled();
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openEventId]);
  useEffect(() => {
    if (restored && restored.reopenEventId) save({ reopenEventId: null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    save({ origin, radiusKm, category, events, commune, view, period, privateEvents });
  }, [origin, radiusKm, category, events, commune, view, period, privateEvents]);

  // La position de l'appareil n'est jamais demandée en silence : seul le cas « déjà accordée » la lit tout de suite (aucune fenêtre de demande ne s'ouvre).
  useEffect(() => {
    if (restored && restored.origin) return undefined;
    let cancelled = false;
    try {
      const query = navigator.permissions?.query?.({ name: "geolocation" });
      if (query) {
        query
          .then((p) => {
            if (!cancelled && p.state === "granted") geo.requestPosition();
          })
          .catch(() => {});
      }
    } catch {
      // navigateur sans API de permissions : on attend le bouton
    }
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (geo.status === "granted" && geo.position) {
      setEvents(null);
      setOrigin({ lat: geo.position.lat, lng: geo.position.lng, label: "" });
    }
  }, [geo.status, geo.position]);

  // La liste des catégories (celle du code, complétée par la plateforme de gestion) : les puces de filtre et les noms affichés.
  useEffect(() => {
    let cancelled = false;
    loadEventCategories().then((list) => {
      if (!cancelled) setCategoryList(list);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Les événements autour du point de départ. Au retour d'une fiche, la liste gardée reste affichée pendant la relecture en silence ;
  // un changement de rayon ou de point de départ vide la liste (on ne montre jamais les événements d'un autre rayon).
  useEffect(() => {
    if (!origin) return undefined;
    let cancelled = false;
    if (!firstLoad.current) setEvents(null);
    firstLoad.current = false;
    setLoadFailed(false);
    loadNearbyEvents(origin.lat, origin.lng, radiusKm * 1000).then((res) => {
      if (cancelled) return;
      if (res.error) {
        setLoadFailed(true);
        return;
      }
      setEvents(res.events);
    });
    return () => {
      cancelled = true;
    };
  }, [origin, radiusKm, retryTick]);

  const submitCommune = async () => {
    const name = commune.trim();
    if (!name || communeBusy) return;
    setCommuneBusy(true);
    setCommuneError(null);
    const coords = await geocodeCityForProfile(name, COUNTRY_ISO_CODES.belgique);
    setCommuneBusy(false);
    if (!coords) {
      setCommuneError("Commune introuvable.\nVérifie l'orthographe.");
      return;
    }
    setEvents(null);
    setOrigin({ lat: coords.lat, lng: coords.lng, label: name });
  };

  const changeOrigin = () => {
    setOrigin(null);
    setEvents(null);
    setLoadFailed(false);
  };

  const now = new Date();
  const all = events || [];
  const categoryChips = [{ key: "all", label: "Tout" }, ...categoryList.map((c) => ({ key: c.code, label: c.fr }))];
  const activeCategory = categoryChips.some((c) => c.key === category) ? category : "all";
  const shown = all.filter((e) => activeCategory === "all" || e.categories.includes(activeCategory));
  // Les événements privés se rangent dans la même liste, par jour et par heure, sous « Tout » seulement.
  const privateShown = activeCategory === "all" ? privateEvents : [];
  // La carte montre aussi mes événements privés (sous « Tout » seulement, sans les annulés ni les masqués par la modération ; seuls ceux qui ont une position y ont une épingle), triés avec les autres par jour et par heure.
  const mapSource = privateShown.length > 0 ? [...shown, ...privateShown.filter((e) => e.status !== "cancelled" && e.status !== "hidden")].sort((a, b) => a.startsAt - b.startsAt) : shown;
  const groups = groupEventsByDay(privateShown.length > 0 ? [...shown, ...privateShown].sort((a, b) => a.startsAt - b.startsAt) : shown, now);
  const renderGroups = (list) =>
    list.map((group) => (
      <div key={group.key} data-cal-day={group.key} style={{ marginBottom: "8px" }}>
        {/* Le jour est surligné en vert très léger sur toute la ligne, sans trait dessous (décidé par Mehdi le 2026-12-24 : « mettre les jours en avant »). */}
        <BlockTitle style={{ marginBottom: "4px", fontSize: "14px", alignItems: "center", padding: "7px 10px", borderBottom: "none", borderRadius: "6px", background: `${COLORS.amber}24` }}>
          {group.title}
        </BlockTitle>
        {group.events.map((ev, i) => (
          <EventRow key={ev.id} event={ev} categoryList={categoryList} now={now} last={i === group.events.length - 1} onClick={() => setOpened(ev)} />
        ))}
      </div>
    ));

  const noteStyle = { whiteSpace: "pre-line", fontSize: "13px", color: COLORS.inkSoft, margin: "0 0 12px" };

  return (
    <div style={{ padding: "8px 20px 28px", display: "flex", flexDirection: "column", flex: 1 }}>
      <PageHeader onBack={onBack} />
      {/* Créer un événement privé (décidé par Mehdi le 2026-12-25) : un « + » rond plein (vert fluo, signe foncé, comme le « + » d'ajout de Mes Bibros) au bout du bandeau de titre, pour les comptes connectés.
          La bascule Liste | Carte passe sur sa propre ligne, sous le titre : à 340 px la ligne du titre n'a pas la place pour les deux. */}
      <FeatureTitle
        icon="calendar"
        motif="calendar"
        action={myBibroCode && <TitlePlusButton data-cal-create-private onClick={() => setCreating(true)} label="Créer un événement privé" />}
      >
        Biba<span style={{ color: COLORS.amber }}>Cal</span>
      </FeatureTitle>
      {origin && (
        <div role="group" aria-label="Affichage" data-cal-view-toggle style={{ alignSelf: "flex-start", display: "flex", padding: "2px", borderRadius: "999px", border: `2px solid ${COLORS.paperAlt}`, marginBottom: "14px" }}>
          {CAL_VIEWS.map((v) => (
            <button
              key={v.key}
              type="button"
              data-cal-view={v.key}
              aria-pressed={view === v.key}
              onClick={() => {
                viewTouched.current = true;
                setView(v.key);
                // « Reprendre le dernier affichage sélectionné » : ce choix devient l'affichage par défaut du compte.
                if (rememberView && onRememberView && v.key !== normalizeCalView(defaultView)) onRememberView(v.key);
              }}
              style={{ border: "none", borderRadius: "999px", padding: "5px 12px", fontSize: "12px", fontWeight: 700, cursor: "pointer", background: view === v.key ? COLORS.amber : "transparent", color: view === v.key ? COLORS.paper : COLORS.inkSoft }}
            >
              {v.label}
            </button>
          ))}
        </div>
      )}

      {!origin && (
        <div data-cal-origin-chooser style={{ marginBottom: "16px" }}>
          <button
            type="button"
            onClick={geo.requestPosition}
            disabled={geo.status === "loading"}
            style={{ background: COLORS.surfaceAlt, border: "none", borderRadius: "12px", padding: "14px 16px", cursor: "pointer", display: "flex", flexDirection: "column", width: "100%" }}
          >
            <span style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%" }}>
              <span style={{ display: "flex", alignItems: "center", gap: "10px", fontWeight: 700, fontSize: "14.5px", color: COLORS.chalkWhite }}>
                <span style={{ width: "36px", height: "24px", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                  <NavIcon name="map-pin" size={24} color={COLORS.amber} />
                </span>
                {geo.status === "loading" ? "Recherche..." : "Events autour de moi"}
              </span>
              {geo.status !== "loading" && (
                <span style={{ width: "20px", height: "20px", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                  <NavIcon name="arrow-right-circle" size={20} color={COLORS.amber} />
                </span>
              )}
            </span>
            {geo.status === "denied" && <span style={{ whiteSpace: "pre-line", display: "block", fontSize: "11px", color: COLORS.inkSoft, fontWeight: 500, marginTop: "4px", textAlign: "left" }}>{"Position refusée.\nActive-la dans les réglages de ton navigateur ou choisis une commune."}</span>}
            {geo.status === "unavailable" && <span style={{ whiteSpace: "pre-line", display: "block", fontSize: "11px", color: COLORS.inkSoft, fontWeight: 500, marginTop: "4px", textAlign: "left" }}>{"Géolocalisation non disponible sur cet appareil.\nChoisis une commune."}</span>}
            {geo.status === "error" && <span style={{ whiteSpace: "pre-line", display: "block", fontSize: "11px", color: COLORS.inkSoft, fontWeight: 500, marginTop: "4px", textAlign: "left" }}>{"La position n'a pas pu être lue.\nRéessaie ou choisis une commune."}</span>}
          </button>

          <label style={{ display: "block", fontSize: "13px", fontWeight: 600, color: COLORS.inkSoft, margin: "18px 0 6px" }}>Ou choisis une commune</label>
          <CityAutocomplete
            value={commune}
            onChange={(v) => {
              setCommune(v);
              setCommuneError(null);
            }}
            country="Belgique"
            style={inputStyle}
          />
          {communeError && <p style={{ ...noteStyle, color: COLORS.alert, margin: "8px 0 0" }}>{communeError}</p>}
          <PrimaryButton onClick={submitCommune} disabled={!commune.trim() || communeBusy} style={{ width: "100%", marginTop: "12px" }}>
            {communeBusy ? "Recherche..." : "Voir les events"}
          </PrimaryButton>
        </div>
      )}

      {!origin && privateEvents.length > 0 && <div data-cal-private-only>{renderGroups(groupEventsByDay(privateEvents, now))}</div>}

      {origin && (
        <>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", marginBottom: "10px" }}>
            <span style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "13px", fontWeight: 700, color: COLORS.inkSoft, minWidth: 0 }}>
              <NavIcon name="map-pin" size={15} color={COLORS.amber} />
              <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{origin.label ? `Autour de ${origin.label}` : "Autour de toi"}</span>
            </span>
            <button type="button" onClick={changeOrigin} style={{ background: "none", border: "none", color: COLORS.inkSoft, fontSize: "12px", textDecoration: "underline", cursor: "pointer", flexShrink: 0 }}>
              Changer
            </button>
          </div>

          <RadiusSlider
            value={radiusKm}
            onCommit={(km) => {
              radiusTouched.current = true;
              setRadiusKm(km);
              // « Reprendre le dernier rayon sélectionné » : ce choix devient le rayon par défaut du compte.
              if (rememberRadius && onRememberRadius && km !== normalizeCalRadius(defaultRadiusKm)) onRememberRadius(km);
            }}
          />
          {events === null && <div style={{ height: "1px", background: COLORS.paperAlt, marginBottom: "16px" }} />}
          {events !== null && <CategoryChips chips={categoryChips} active={activeCategory} onChange={setCategory} bottomLine />}

          {events === null && !loadFailed && <p style={{ ...noteStyle, fontStyle: "italic" }}>Recherche...</p>}
          {events === null && loadFailed && (
            <div>
              <p style={noteStyle}>{"Les events n'ont pas pu être chargés.\nRéessaie dans un instant."}</p>
              <PrimaryButton onClick={() => setRetryTick((t) => t + 1)} style={{ width: "100%" }}>
                Réessayer
              </PrimaryButton>
            </div>
          )}
          {events !== null && all.length === 0 && privateShown.length === 0 && (
            <p data-cal-empty style={noteStyle}>{radiusKm >= CAL_RADIUS.max ? "Aucun event près de toi pour l'instant." : "Aucun event près de toi pour l'instant.\nÉlargis le rayon pour en voir plus."}</p>
          )}
          {events !== null && all.length > 0 && shown.length === 0 && <p data-cal-empty style={noteStyle}>Aucun event dans cette catégorie.</p>}

          {view === "map" && events !== null && (shown.length > 0 || privateShown.length > 0) && (
            groupEventsByPlace(mapSource).length > 0 ? (
              <BibaCalMap events={mapSource.filter((e) => eventInPeriod(e, period, now))} origin={origin} radiusKm={radiusKm} now={now} period={period} onPeriodChange={setPeriod} onOpenEvent={setOpened} />
            ) : (
              <p data-cal-empty style={noteStyle}>Aucun event localisé pour l'instant.</p>
            )
          )}

          {view === "list" && renderGroups(groups)}
        </>
      )}

      <PageFooterNav onBack={onBack} />

      {creating && (
        <PrivateEventForm
          onClose={() => setCreating(false)}
          onCreated={async (id, { inviteFailed = false, imageFailed = false } = {}) => {
            setCreating(false);
            setPrivateTick((t) => t + 1);
            const created = await loadPrivateEventById(id);
            if (created) setOpened(created);
            // L'événement existe, seules l'image ou les invitations ont échoué : on le dit ; on peut inviter depuis la fiche et remettre l'image avec le crayon.
            if (imageFailed && inviteFailed) notify("L'événement est créé mais l'image et les invitations n'ont pas pu partir.\nTu peux les ajouter depuis la fiche.");
            else if (imageFailed) notify("L'événement est créé mais l'image n'a pas pu être ajoutée.\nTu peux la remettre avec le crayon.");
            else if (inviteFailed) notify("L'événement est créé mais les invitations n'ont pas pu partir.\nTu peux inviter depuis la fiche.");
          }}
        />
      )}

      {opened && (
        <EventDetailOverlay
          event={opened}
          categoryList={categoryList}
          now={now}
          onClose={() => {
            setOpened(null);
            setReopenParticipants(false);
          }}
          onOpenVenue={(venueId) => {
            setOpened(null);
            setReopenParticipants(false);
            onOpenVenue(venueId);
          }}
          onOpenProfile={
            onOpenBibaxProfile
              ? (code) => {
                  save({ reopenEventId: opened.id });
                  onOpenBibaxProfile(code);
                }
              : null
          }
          participantsOpenAtStart={reopenParticipants}
          myRoomCodes={myRoomCodes}
          onCreateRoom={onCreateRoom}
          onOpenRoom={onOpenRoom}
          onEventChange={async () => {
            // Modifié ou annulé par son organisateur : on relit l'événement pour la fiche, et la liste se relit.
            const fresh = await loadPrivateEventById(opened.id);
            if (fresh) setOpened(fresh);
            setPrivateTick((t) => t + 1);
          }}
        />
      )}
    </div>
  );
}
