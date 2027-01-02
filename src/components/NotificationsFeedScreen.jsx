// ============================================================
// Fil de notifications — accessible depuis la barre d'accès
// rapide. Liste réelle, stockée en base (notifications_feed),
// distincte des préférences de notifications (dans Paramètres).
// Marque tout comme lu à l'ouverture.
// ============================================================
import predictIconUrl from "../assets/brand/predict.svg";
import React, { useState, useEffect } from "react";
import { thousands } from "../thousands.js";
import { FizzToken } from "./WalletScreen.jsx";
import { BrandWords } from "./BrandWords.jsx";
import { BarLifeDisc } from "./BarLifeScreen.jsx";
import { COLORS } from "../constants.js";
import { NavIcon } from "./icons.jsx";
import { PageHeader, EntityAvatar } from "./ui.jsx";
import { FeatureTitle } from "./FeatureTitle.jsx";
import { loadMyNotifications, markAllNotificationsRead, loadPendingBibaxRequests, respondBibaxRequest, respondNotification, getSession, loadMyClubInvitations, loadMyDeclinedClubInvitations, respondClubInvitation, reopenClubInvitation } from "../data/sharedDirectories.js";
import { loadBibroCodes } from "../data/profiles.js";
import { answerCheckersInvitation, getCheckersGame } from "../data/checkersGames.js";
import { answerDartsInvitation, getDartsGame } from "../data/dartsGames.js";
import { answerPoolInvitation, getPoolGame } from "../data/poolGames.js";
import { answerPinballInvitation, getPinballGame } from "../data/pinballGames.js";
import { sendPushNotification } from "../data/sharedDirectories.js";
import { usePlayGameName } from "../data/playGames.js";
import { BibaxProfilePreviewScreen } from "./BibaxProfilePreviewScreen.jsx";
import { ProfileNavContext } from "../contexts.js";
import { notify } from "./MessageToast.jsx";
import { EventReminderRow } from "./EventReminderRow.jsx";
import { BibaMeetNotificationRow } from "./BibaMeetNotificationRow.jsx";
import { MEET_NOTIFICATION_TYPES } from "../data/bibaMeet.js";
import { parseReminderInfo, formatReminderWhen } from "../data/bibaCal.js";

const TYPE_LABELS = (myGender) => ({
  pulse_bix: "a Bixé ta publication",
  pulse_comment: "a commenté ta publication",
  pulse_sante: "a dit Cheers à ta publication",
  bibax_request: "t'a envoyé une demande Bibax",
  bibax_accepted: "a accepté ta demande Bibax",
  salon_invite: "t'invite à rejoindre un BibaRoom",
  salon_invite_accepted: "a rejoint ton BibaRoom",
  club_invitation: "t'invite à rejoindre un BibaClub",
  // Invitation directe à une partie de dames en ligne (script SQL 5 des dames) : Accepter entre dans la partie et l'ouvre, Refuser prévient l'hôte. L'entité est le code de la partie.
  checkers_invitation: "t'invite à une partie de Dames",
  // Réponse de l'invité, pour l'hôte (script SQL 6 des dames) : « accepté » mène à la partie, « refusé » prévient seulement.
  checkers_invitation_accepted: "a accepté ton invitation à une partie de Dames",
  checkers_invitation_declined: "a refusé ton invitation à une partie de Dames",
  darts_invitation: "t'invite à une partie de fléchettes",
  darts_invitation_accepted: "a accepté ton invitation à une partie de fléchettes",
  darts_invitation_declined: "a refusé ton invitation à une partie de fléchettes",
  pool_invitation: "t'invite à une partie de billard",
  pool_invitation_accepted: "a accepté ton invitation à une partie de billard",
  pool_invitation_declined: "a refusé ton invitation à une partie de billard",
  pinball_invitation: "t'invite à une partie de flipper",
  pinball_invitation_accepted: "a accepté ton invitation à une partie de flipper",
  pinball_invitation_declined: "a refusé ton invitation à une partie de flipper",
  // Invitation à un événement privé de BibaCal (SQL 24, décidé par Mehdi le 2026-12-25) : le titre est dans `previewText`, le début dans `postPreview` (JSON { s }).
  private_event_invitation: "t'invite à un événement privé",
  // L'organisateur a changé le début, la fin ou le lieu (SQL 26) : la nouvelle date est dans `postPreview`. Ou il a annulé l'événement : la date prévue y est.
  private_event_update: "a modifié un événement privé",
  private_event_cancelled: "a annulé un événement privé",
  // La vraie conjugaison suit le vrai genre du destinataire (celui qui reçoit et lit la
  // notification), pas celui de l'auteur du tag.
  story_tag: `t'a ${myGender === "female" ? "taguée" : "tagué"} dans une Story`,
});

// Notifications qui parlent d'une personne plutôt que d'une publication : y toucher ouvre sa
// fiche.
const PROFILE_TYPES = ["bibax_request", "bibax_accepted"];

// Les notifications d'un événement privé (invitation, modification, annulation) : même ligne (titre, jour et heure) ; y toucher ouvre la fiche.
const PRIVATE_EVENT_TYPES = ["private_event_invitation", "private_event_update", "private_event_cancelled"];

// L'alerte envoyée à l'organisateur quand la modération masque son événement privé (type `private_event_hidden`, SQL 33, décidé par Mehdi le 2026-12-26) : pas de personne derrière (la modération reste anonyme),
// un petit rond avec le cadenas ; `previewText` = le titre de l'événement. Y toucher ouvre la fiche (où il est marqué « Masqué par la modération »).
// La raison facultative de la modération (SQL 34) est dans `postPreview` (JSON { s, r }) ; rend le texte, ou null.
const hiddenReasonOf = (n) => {
  try {
    const r = JSON.parse(n.postPreview || "{}").r;
    return typeof r === "string" && r.trim() ? r.trim() : null;
  } catch (e) {
    return null;
  }
};

function PrivateEventHiddenRow({ n, onOpenEvent }) {
  const reason = hiddenReasonOf(n);
  return (
    <div
      data-private-event-hidden={n.id}
      onClick={() => n.entityId && onOpenEvent && onOpenEvent(n.entityId)}
      style={{ display: "flex", alignItems: "center", gap: "12px", width: "100%", borderBottom: `1px solid ${COLORS.paperAlt}`, padding: "14px", textAlign: "left", cursor: n.entityId && onOpenEvent ? "pointer" : "default", color: COLORS.ink, opacity: n.read ? 0.7 : 1, boxSizing: "border-box" }}
    >
      <span style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "40px", height: "40px", borderRadius: "50%", background: COLORS.paperAlt, flexShrink: 0 }}>
        <NavIcon name="lock" size={19} color={COLORS.pinkFluo} />
      </span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: "block", fontSize: "14px", overflowWrap: "anywhere" }}>
          Ton événement <strong>« {n.previewText || "…"} »</strong> a été masqué par la modération.
        </span>
        {reason && <span data-private-event-hidden-reason style={{ display: "block", fontSize: "13px", color: COLORS.pinkFluo, marginTop: "2px", overflowWrap: "anywhere" }}>Raison : {reason}</span>}
        <div style={{ fontSize: "12px", color: COLORS.inkSoft, marginTop: "2px" }}>{timeAgo(n.createdAt)}</div>
      </span>
      {!n.read && <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: COLORS.amber, flexShrink: 0 }} />}
    </div>
  );
}

// L'alerte envoyée à l'organisateur quand la modération rétablit son événement privé masqué (type `private_event_restored`, SQL 34, décidé par Mehdi le 2026-12-27) : même ligne que « masqué »,
// avec le cadenas en vert fluo ; `previewText` = le titre. Y toucher ouvre la fiche.
function PrivateEventRestoredRow({ n, onOpenEvent }) {
  return (
    <div
      data-private-event-restored={n.id}
      onClick={() => n.entityId && onOpenEvent && onOpenEvent(n.entityId)}
      style={{ display: "flex", alignItems: "center", gap: "12px", width: "100%", borderBottom: `1px solid ${COLORS.paperAlt}`, padding: "14px", textAlign: "left", cursor: n.entityId && onOpenEvent ? "pointer" : "default", color: COLORS.ink, opacity: n.read ? 0.7 : 1, boxSizing: "border-box" }}
    >
      <span style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "40px", height: "40px", borderRadius: "50%", background: COLORS.paperAlt, flexShrink: 0 }}>
        <NavIcon name="lock" size={19} color={COLORS.amber} />
      </span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: "block", fontSize: "14px", overflowWrap: "anywhere" }}>
          Ton événement <strong>« {n.previewText || "…"} »</strong> a été rétabli par la modération.
        </span>
        <div style={{ fontSize: "12px", color: COLORS.inkSoft, marginTop: "2px" }}>{timeAgo(n.createdAt)}</div>
      </span>
      {!n.read && <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: COLORS.amber, flexShrink: 0 }} />}
    </div>
  );
}

// Une contribution validée dans la Gestion (type `fizz_credit`, 2026-12-31, accord de Mehdi à 19:45) : pas de personne derrière, le jeton Fizz ; `previewText` = le nom de la fiche (vide pour une
// suggestion), `postPreview` = JSON { n: les Fizz gagnés, r: la raison }. Y toucher ouvre le portefeuille.
const FIZZ_TEXTS = { new_drink: ["Ton produit", "est validé"], new_venue: ["Ton lieu", "est validé"], new_shop: ["Ton shop", "est validé"], report: ["Ta suggestion", "est acceptée"] };
// Le bar commun de BarLife (script bibamus-sql-barlife-5-associes.sql) : `previewText` = le nom du bar, `postPreview` = JSON { k: ce qui s'est passé, n: ma part }. Y toucher ouvre le Lac.
// Un pourboire laissé pendant une visite (type `bar_tip`, script 8) : même ligne, y toucher ouvre le jeu.
const LAKE_NEWS = { open: "est à vous trois. Choisissez son thème", yes: "a un associé de plus", no: "attend toujours : une invitation est refusée", left: "perd un associé. Tu peux inviter quelqu'un d'autre", sold: "est vendu", trouble: "a un imprévu. À vous de décider" };
function LakeRow({ n, onOpenLake }) {
  let info = {};
  try {
    info = JSON.parse(n.postPreview || "{}") || {};
  } catch (e) {
    info = {};
  }
  const who = n.actorName || "Un de tes Bibax";
  const bar = <strong>« {n.previewText} »</strong>;
  return (
    <div data-lake-news={n.type} onClick={() => onOpenLake && onOpenLake(n.type !== "bar_tip" && n.type !== "beer_ready" && n.type !== "match_soon")} style={{ display: "flex", alignItems: "center", gap: "12px", width: "100%", borderBottom: `1px solid ${COLORS.paperAlt}`, padding: "14px", textAlign: "left", cursor: "pointer", color: COLORS.ink, opacity: n.read ? 0.7 : 1, boxSizing: "border-box" }}>
      <BarLifeDisc size={40} />
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: "block", fontSize: "14px", overflowWrap: "anywhere" }}>{n.type === "match_soon" ? <>Match au Stade aujourd'hui à {info.h} h. Prépare {n.previewText ? bar : "ton bar"}.</> : n.type === "beer_ready" ? <>Ton brassin de {bar} est prêt. Il est en vente dans tes bars.</> : n.type === "bar_tip" ? <><strong>{who}</strong> a visité ta ville et t'a laissé un pourboire.</> : n.type === "lake_invitation" ? <><strong>{who}</strong> t'invite à t'associer au bar {bar}.</> : n.type === "lake_vote" ? <><strong>{who}</strong> propose un vote au bar {bar}.</> : <>Le bar {bar} {LAKE_NEWS[info.k] || "a changé"}.</>}</span>
        {Number(info.n) > 0 && <span style={{ display: "block", fontSize: "13.5px", fontWeight: 700, color: COLORS.amber, marginTop: "2px" }}>+ {thousands(Number(info.n))} <BrandWords>Fizz</BrandWords></span>}
        <div style={{ fontSize: "12px", color: COLORS.inkSoft, marginTop: "2px" }}>{timeAgo(n.createdAt)}</div>
      </span>
      {!n.read && <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: COLORS.amber, flexShrink: 0 }} />}
    </div>
  );
}
// Un défi de Predict (type `predict_duel`, script bibamus-sql-jeux-12-predict.sql) : `previewText` = le match, `postPreview` = JSON { k: ce qui s'est passé, n: les Fizz gagnés }. Y toucher ouvre le jeu.
function PredictRow({ n, onOpenPredict }) {
  let info = {};
  try {
    info = JSON.parse(n.postPreview || "{}") || {};
  } catch (e) {
    info = {};
  }
  const who = <strong>{n.actorName || "Un de tes Bibax"}</strong>;
  const match = <strong>{n.previewText}</strong>;
  return (
    <div data-predict-news={info.k} onClick={() => onOpenPredict && onOpenPredict()} style={{ display: "flex", alignItems: "center", gap: "12px", width: "100%", borderBottom: `1px solid ${COLORS.paperAlt}`, padding: "14px", textAlign: "left", cursor: "pointer", color: COLORS.ink, opacity: n.read ? 0.7 : 1, boxSizing: "border-box" }}>
      <span style={{ width: "40px", height: "40px", borderRadius: "50%", background: COLORS.surface, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><img src={predictIconUrl} alt="" style={{ width: "25px", height: "25px" }} /></span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: "block", fontSize: "14px", overflowWrap: "anywhere" }}>{info.k === "yes" ? <>{who} accepte ton défi sur {match}.</> : info.k === "win" ? <>Tu gagnes ton défi contre {who} sur {match} !</> : info.k === "lose" ? <>{who} gagne votre défi sur {match}.</> : info.k === "draw" ? <>Égalité avec {who} sur {match}.</> : <>{who} te défie sur {match}.</>}</span>
        {Number(info.n) > 0 && <span style={{ display: "block", fontSize: "13.5px", fontWeight: 700, color: COLORS.amber, marginTop: "2px" }}>+ {thousands(Number(info.n))} <BrandWords>Fizz</BrandWords></span>}
        <div style={{ fontSize: "12px", color: COLORS.inkSoft, marginTop: "2px" }}>{timeAgo(n.createdAt)}</div>
      </span>
      {!n.read && <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: COLORS.amber, flexShrink: 0 }} />}
    </div>
  );
}
function FizzCreditRow({ n, onOpenWallet }) {
  let info = {};
  try {
    info = JSON.parse(n.postPreview || "{}") || {};
  } catch (e) {
    info = {};
  }
  const [what, done] = FIZZ_TEXTS[info.r] || ["Ta contribution", "est validée"];
  return (
    <div
      data-fizz-credit={n.id}
      onClick={() => onOpenWallet && onOpenWallet()}
      style={{ display: "flex", alignItems: "center", gap: "12px", width: "100%", borderBottom: `1px solid ${COLORS.paperAlt}`, padding: "14px", textAlign: "left", cursor: "pointer", color: COLORS.ink, opacity: n.read ? 0.7 : 1, boxSizing: "border-box" }}
    >
      <FizzToken size={40} />
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: "block", fontSize: "14px", overflowWrap: "anywhere" }}>
          {what} {n.previewText && <strong>« {n.previewText} » </strong>}
          {done}.
        </span>
        {Number(info.n) > 0 && <span style={{ display: "block", fontSize: "13.5px", fontWeight: 700, color: COLORS.amber, marginTop: "2px" }}>+ {thousands(Number(info.n))} <BrandWords>Fizz</BrandWords></span>}
        <div style={{ fontSize: "12px", color: COLORS.inkSoft, marginTop: "2px" }}>{timeAgo(n.createdAt)}</div>
      </span>
      {!n.read && <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: COLORS.amber, flexShrink: 0 }} />}
    </div>
  );
}

// Le début de l'événement d'une invitation privée : `postPreview` est un JSON { s } ; rend un Date, ou null s'il est illisible.
const inviteStart = (n) => {
  const info = parseReminderInfo(n.postPreview);
  return info ? info.startsAt : null;
};

function timeAgo(iso) {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "À l'instant";
  if (mins < 60) return `Il y a ${mins} min`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `Il y a ${hours} h`;
  const days = Math.floor(hours / 24);
  return `Il y a ${days} j.`;
}

// Les lignes qui portent « Jouer à <nom du jeu> » (le refus n'en a pas : il n'y a rien à jouer).
const CHECKERS_PLAY_TYPES = ["checkers_invitation", "checkers_invitation_accepted", "darts_invitation", "darts_invitation_accepted", "pool_invitation", "pool_invitation_accepted", "pinball_invitation", "pinball_invitation_accepted"];
// Les jeux en ligne partagent les mêmes lignes et les mêmes gestes ; seuls changent leur nom, leurs fonctions et leur mot.
const GAME_INVITES = {
  checkers: { word: "une partie de Dames", get: getCheckersGame, answer: answerCheckersInvitation },
  darts: { word: "une partie de fléchettes", get: getDartsGame, answer: answerDartsInvitation },
  pool: { word: "une partie de billard", get: getPoolGame, answer: answerPoolInvitation },
  pinball: { word: "une partie de flipper", get: getPinballGame, answer: answerPinballInvitation },
};
const gameOfType = (type) => Object.keys(GAME_INVITES).find((k) => type.startsWith(`${k}_`)) || "checkers";
const isGameInvite = (type) => Object.keys(GAME_INVITES).some((k) => type === `${k}_invitation`);

export function NotificationsFeedScreen({ onBack, onOpenPulseEntry, onOpenBibaxProfile, onRespondSalonInvite, myGender, myName, onOpenWallet, onOpenPredict, onOpenLake, onOpenCheckersGame, onOpenDartsGame, onOpenPoolGame, onOpenPinballGame, onOpenTaggedStory, onOpenClub, myBibroCode, onOpenVenue, onOpenDrink, onOpenBrand, onOpenProducer, onOpenEvent, onOpenMeet }) {
  const [notifications, setNotifications] = useState(null);
  const [pendingBibax, setPendingBibax] = useState([]);
  const [respondedIds, setRespondedIds] = useState({});
  const [busyId, setBusyId] = useState(null);
  const [checkersErrors, setCheckersErrors] = useState({});
  const gameNames = { checkers: usePlayGameName("checkers"), darts: usePlayGameName("darts"), pool: usePlayGameName("pool"), pinball: usePlayGameName("pinball") };
  const openOnline = { checkers: onOpenCheckersGame, darts: onOpenDartsGame, pool: onOpenPoolGame, pinball: onOpenPinballGame };
  // Code Bibax par identifiant de compte — le fil ne connaît que les identifiants, alors que
  // les fiches s'ouvrent à partir d'un code.
  const [bibroCodes, setBibroCodes] = useState({});
  const [viewedProfileCode, setViewedProfileCode] = useState(null);
  // Invitations à un BibaClub, par club : { id, state } avec state = « pending » (en attente), « declined »
  // (refusée, mais on peut encore changer d'avis), « joined » (je suis dans le club), « requested » (un
  // administrateur doit valider mon entrée) ou « expired ». null tant que ce n'est pas connu. La
  // notification, elle, reste dans le fil une fois l'invitation traitée ou périmée : c'est cet état,
  // donné par le serveur, qui dit si l'on peut encore y répondre.
  const [clubInv, setClubInv] = useState(null);
  const [clubInvBusy, setClubInvBusy] = useState(null);
  const [clubInvErrors, setClubInvErrors] = useState({});
  // Mon propre rond de profil mène à MON profil. L'écran ne reçoit pas mon identifiant, on le
  // lit donc depuis la session plutôt que de le faire descendre depuis le routeur.
  const [myUserId, setMyUserId] = useState(null);
  const { goToProfile } = React.useContext(ProfileNavContext);

  useEffect(() => {
    getSession().then((s) => setMyUserId(s?.user?.id || null));
  }, []);

  useEffect(() => {
    loadMyNotifications().then(async (list) => {
      setNotifications(list);
      if (list.some((n) => n.type === "club_invitation")) {
        Promise.all([loadMyClubInvitations(), loadMyDeclinedClubInvitations()]).then(([pending, declined]) => {
          // Sans la liste des invitations en attente, on n'affirme rien. Sans celle des refus (par exemple
          // tant que le serveur ne la fournit pas), on garde les invitations en attente telles quelles.
          if (pending.error) return;
          const map = {};
          if (!declined.error) for (const i of declined.invitations) map[i.clubId] = { id: i.id, state: "declined" };
          for (const i of pending.invitations) map[i.clubId] = { id: i.id, state: "pending" };
          setClubInv(map);
        });
      }
      const unreadIds = list.filter((n) => !n.read).map((n) => n.id);
      if (unreadIds.length > 0) markAllNotificationsRead();
      const actorIds = list.map((n) => n.actorId).filter(Boolean);
      if (actorIds.length > 0) setBibroCodes(await loadBibroCodes(actorIds));
    });
    loadPendingBibaxRequests().then(setPendingBibax);
  }, []);

  const openProfile = (actorId) => {
    if (actorId && actorId === myUserId) {
      goToProfile();
      return;
    }
    const code = bibroCodes[actorId];
    if (code) setViewedProfileCode(code);
  };

  const handleClick = (n) => {
    if (n.entityType === "pulse_event" && onOpenPulseEntry) onOpenPulseEntry(n.entityId, n.type === "pulse_comment");
    // Les notifications liées à une personne ouvrent sa fiche à partir de son compte. L'ancien
    // code passait entityId, qui est l'identifiant de la relation et non un code Bibax.
    else if (PROFILE_TYPES.includes(n.type) || n.entityType === "bibax_relationship") openProfile(n.actorId);
    // Un tag dans une Story ouvre directement cette Story précise — sinon la personne devrait
    // la retrouver elle-même dans la barre de Stories, parmi toutes les autres.
    else if (n.type === "story_tag" && n.entityId && onOpenTaggedStory) onOpenTaggedStory(n.entityId);
    // Une invitation dans un BibaClub ouvre la page de ce club (on peut aussi y répondre directement
    // depuis le fil, avec les boutons Accepter / Refuser).
    else if (n.type === "club_invitation" && n.entityId && onOpenClub) onOpenClub(n.entityId);
    // Une invitation à un événement privé ouvre sa fiche (où l'on répond : On Fire !, Rappel ou Nope !) ; une modification ou une annulation aussi.
    else if (PRIVATE_EVENT_TYPES.includes(n.type) && n.entityId && onOpenEvent) onOpenEvent(n.entityId);
    // « Bob a accepté ton invitation » : toucher la ligne ouvre la partie (la salle d'attente, puis le réglage des règles).
    else if (Object.keys(GAME_INVITES).some((k) => n.type === `${k}_invitation_accepted`) && n.entityId && openOnline[gameOfType(n.type)]) openCheckersFromFeed(n);
  };

  const openCheckersFromFeed = async (n) => {
    if (busyId === n.id) return;
    setBusyId(n.id);
    const res = await GAME_INVITES[gameOfType(n.type)].get(n.entityId);
    setBusyId(null);
    if (res.error) notify(/_network$/.test(res.error) ? "Connexion impossible" : "Une erreur est survenue", "error");
    else if (!res.game) notify("Cette partie n'est plus disponible.", "error");
    else openOnline[gameOfType(n.type)](res.game);
  };

  const respondBibax = async (n, accept) => {
    const request = pendingBibax.find((r) => r.userId === n.actorId);
    if (!request) return;
    setBusyId(n.id);
    const result = await respondBibaxRequest(request.relationshipId, accept);
    if (!result?.error) await respondNotification(n.id, accept);
    setBusyId(null);
    if (result?.error) {
      notify(result.error);
      return;
    }
    setRespondedIds((prev) => ({ ...prev, [n.id]: accept ? "accepted" : "declined" }));
  };

  const setClubState = (clubId, entry) => setClubInv((m) => ({ ...(m || {}), [clubId]: entry }));

  // Accepter ou refuser une invitation à un BibaClub directement depuis le fil. Le serveur répond :
  // « active » (je suis dans le club), « pending » (un administrateur doit valider), « declined » ou
  // « expired » ; ses messages d'erreur sont affichés tels quels.
  const respondClubInvite = async (n, accept) => {
    const entry = clubInv?.[n.entityId];
    if (!entry) return;
    setClubInvBusy(n.id);
    setClubInvErrors((e) => ({ ...e, [n.id]: null }));
    const result = await respondClubInvitation(entry.id, accept);
    setClubInvBusy(null);
    if (result.error) {
      setClubInvErrors((e) => ({ ...e, [n.id]: result.error }));
      if (result.error === "Invitation introuvable.") setClubState(n.entityId, { id: entry.id, state: "expired" });
      return;
    }
    const state = result.status === "active" ? "joined" : result.status === "pending" ? "requested" : result.status === "declined" ? "declined" : "expired";
    setClubState(n.entityId, { id: entry.id, state });
  };

  // Changer d'avis après un refus : l'invitation redevient « en attente » (le club n'est pas prévenu).
  const reopenClubInvite = async (n) => {
    const entry = clubInv?.[n.entityId];
    if (!entry) return;
    setClubInvBusy(n.id);
    setClubInvErrors((e) => ({ ...e, [n.id]: null }));
    const result = await reopenClubInvitation(entry.id);
    setClubInvBusy(null);
    if (result.error) {
      setClubInvErrors((e) => ({ ...e, [n.id]: result.error }));
      if (result.error === "Invitation introuvable.") setClubState(n.entityId, { id: entry.id, state: "expired" });
      return;
    }
    setClubState(n.entityId, { id: entry.id, state: result.status === "pending" ? "pending" : "expired" });
  };

  // Une seule notification par club porte les boutons : la plus récente (les plus anciennes parlent
  // d'invitations déjà traitées).
  const latestClubNotifId = {};
  for (const n of notifications || []) {
    if (n.type !== "club_invitation" || !n.entityId) continue;
    const cur = (notifications || []).find((x) => x.id === latestClubNotifId[n.entityId]);
    if (!cur || new Date(n.createdAt).getTime() > new Date(cur.createdAt).getTime()) latestClubNotifId[n.entityId] = n.id;
  }

  // Invitation à une partie de dames : accepter entre dans la partie et l'ouvre (salle de réglage), refuser prévient l'hôte. « gone » : la partie n'existe plus, est complète ou l'invitation a été remplacée.
  const respondCheckers = async (n, accept) => {
    setBusyId(n.id);
    setCheckersErrors((e) => ({ ...e, [n.id]: null }));
    const res = await GAME_INVITES[gameOfType(n.type)].answer(n.entityId, accept, myName);
    setBusyId(null);
    if (res.error) {
      setCheckersErrors((e) => ({ ...e, [n.id]: /_network$/.test(res.error) ? "Connexion impossible" : "Une erreur est survenue" }));
      return;
    }
    if (res.gone) return setRespondedIds((prev) => ({ ...prev, [n.id]: "gone" }));
    // L'hôte reçoit sa ligne dans le fil (écrite par le serveur) et ce Push depuis mon téléphone : il ne reste pas à attendre.
    notifyCheckersHost(n, !res.declined);
    if (res.declined) return setRespondedIds((prev) => ({ ...prev, [n.id]: "declined" }));
    setRespondedIds((prev) => ({ ...prev, [n.id]: "accepted" }));
    openOnline[gameOfType(n.type)]?.(res.game);
  };

  const notifyCheckersHost = async (n, accepted) => {
    try {
      const code = bibroCodes[n.actorId] || (await loadBibroCodes([n.actorId]))[n.actorId];
      if (!code) return;
      await sendPushNotification([code], gameNames[gameOfType(n.type)], `${myName || "Quelqu'un"} a ${accepted ? "accepté" : "refusé"} ton invitation à ${GAME_INVITES[gameOfType(n.type)].word}`);
    } catch (e) {
      console.error("notifyCheckersHost:", e);
    }
  };

  const respondSalonInvite = async (n, accept) => {
    setBusyId(n.id);
    await respondNotification(n.id, accept);
    await onRespondSalonInvite?.(n.entityId, accept);
    setBusyId(null);
    setRespondedIds((prev) => ({ ...prev, [n.id]: accept ? "accepted" : "declined" }));
  };

  if (viewedProfileCode) {
    // Les cartes du profil ouvrent lieux, produits, marques et producteurs ; au retour, on retrouve la liste des notifications.
    return (
      <BibaxProfilePreviewScreen
        bibroCode={viewedProfileCode}
        onBack={() => setViewedProfileCode(null)}
        myUserId={myUserId}
        myBibroCode={myBibroCode}
        onOpenVenue={onOpenVenue}
        onOpenDrink={onOpenDrink}
        onOpenBrand={onOpenBrand}
        onOpenProducer={onOpenProducer}
      />
    );
  }

  return (
    <div style={{ padding: "8px 20px 28px", display: "flex", flexDirection: "column", flex: 1 }}>
      {/* Même haut de page que les autres écrans et bandeau commun (Mehdi, 2026-12-30). */}
      <PageHeader onBack={onBack} />
      <FeatureTitle icon="bell" iconSize={24} motif="notices" small>
        Notifications
      </FeatureTitle>

      {notifications === null ? (
        <p style={{ fontSize: "13px", color: COLORS.inkSoft, textAlign: "center", marginTop: "40px" }}>Chargement...</p>
      ) : notifications.length === 0 ? (
        <p style={{ fontSize: "13px", color: COLORS.inkSoft, textAlign: "center", marginTop: "40px" }}>Aucune notification pour l'instant.</p>
      ) : (
        <div style={{ flex: 1, overflowY: "auto", margin: "0 -20px" }}>
          {/* Pleine largeur (comme BibaPulse) : le fil sort de la marge de 20 px de la page — c'est le conteneur défilant qui porte la marge négative, sinon il rognerait les lignes —,
              sans bloc, et chaque ligne est séparée de la suivante par un trait de bord à bord. */}
          <div style={{ borderTop: `1px solid ${COLORS.paperAlt}` }}>
            {notifications.map((n, i) => {
              // Rappel BibaCal : une ligne à part (titre de l'événement, jour et heure, trois gestes), sans personne derrière la notification.
              if (n.type === "event_reminder") return <EventReminderRow key={n.id} n={n} timeAgo={timeAgo} onOpenEvent={onOpenEvent} />;
              // BibaMeet (2027-01-02) : dix types, une seule ligne (voir BibaMeetNotificationRow.jsx).
              if (MEET_NOTIFICATION_TYPES.includes(n.type)) return <BibaMeetNotificationRow key={n.id} n={n} timeAgo={timeAgo} myGender={myGender} onOpenMeet={onOpenMeet} />;
              if (n.type === "predict_duel") return <PredictRow key={n.id} n={n} onOpenPredict={onOpenPredict} />;
              if (n.type === "fizz_credit") return <FizzCreditRow key={n.id} n={n} onOpenWallet={onOpenWallet} />;
              if (["lake_invitation", "lake_vote", "lake_news", "bar_tip", "beer_ready", "match_soon"].includes(n.type)) return <LakeRow key={n.id} n={n} onOpenLake={onOpenLake} />;
              if (n.type === "private_event_hidden") return <PrivateEventHiddenRow key={n.id} n={n} onOpenEvent={onOpenEvent} />;
              if (n.type === "private_event_restored") return <PrivateEventRestoredRow key={n.id} n={n} onOpenEvent={onOpenEvent} />;
              const pendingRequest = n.type === "bibax_request" ? pendingBibax.find((r) => r.userId === n.actorId) : null;
              const isActionable = (n.type === "bibax_request" && pendingRequest) || n.type === "salon_invite";
              const responded = n.status === "accepted" || n.status === "declined" ? n.status : respondedIds[n.id];
              // Invitation à un BibaClub : ce que le serveur dit de son état (rien tant qu'on ne le sait pas).
              const isClubInvite = n.type === "club_invitation";
              const clubEntry = isClubInvite && clubInv !== null && latestClubNotifId[n.entityId] === n.id ? clubInv[n.entityId] : undefined;
              const clubState = clubEntry?.state;
              let clubInfo = null;
              if (isClubInvite && clubInv !== null) {
                if (clubState === "joined") clubInfo = { text: "Tu as rejoint le club.", strong: true };
                else if (clubState === "requested") clubInfo = { text: "Demande envoyée : un administrateur doit valider ton arrivée.", strong: true };
                else if (clubState === "declined") clubInfo = { text: "Invitation refusée.", strong: false };
                else if (clubState !== "pending") clubInfo = { text: "Cette invitation n'est plus en attente.", strong: false };
              }
              const clubBusy = clubInvBusy === n.id;
              // Invitation à une partie de dames : en attente (boutons), ou refermée (ce que dit le serveur, ou ma réponse à l'instant).
              const checkersState = isGameInvite(n.type) ? respondedIds[n.id] || (n.status === "pending" ? "pending" : n.status === "accepted" ? "accepted" : n.status === "declined" ? "declined" : "gone") : null;
              const checkersInfo = checkersState && checkersState !== "pending" ? (checkersState === "accepted" ? "Tu as rejoint la partie." : checkersState === "declined" ? "Invitation refusée." : "Cette partie n'est plus disponible.") : null;
              const content = (
                <>
                  {/* Le rond de profil mène à la fiche de son auteur, quel que soit le type de
                      notification. */}
                  <EntityAvatar
                    photoUrl={n.actorAvatarUrl}
                    size={40}
                    onClick={
                      bibroCodes[n.actorId] || n.actorId === myUserId
                        ? (e) => {
                            e.stopPropagation();
                            openProfile(n.actorId);
                          }
                        : undefined
                    }
                  />
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ fontSize: "14px" }}>
                      <strong>{[n.actorName, n.actorLastName].filter(Boolean).join(" ") || "Quelqu'un"}</strong> {TYPE_LABELS(myGender)[n.type] || n.type}
                    </span>
                    {CHECKERS_PLAY_TYPES.includes(n.type) && (
                      <div data-checkers-play-line style={{ fontSize: "13px", color: COLORS.inkSoft, marginTop: "2px" }}>
                        Jouer à <span style={{ color: COLORS.amber, fontWeight: 700 }}>{gameNames[gameOfType(n.type)]}</span>
                      </div>
                    )}
                    <div style={{ fontSize: "12px", color: COLORS.inkSoft, marginTop: "2px" }}>{timeAgo(n.createdAt)}</div>
                    {n.postPreview && !PRIVATE_EVENT_TYPES.includes(n.type) && (
                      <div style={{ fontSize: "12.5px", color: COLORS.inkSoft, marginTop: "4px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        "{n.postPreview}"
                      </div>
                    )}
                    {n.previewText && n.type !== "story_tag" && (
                      <div style={{ fontSize: "12.5px", color: COLORS.ink, marginTop: "4px", fontStyle: "italic", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        « {n.previewText} »
                      </div>
                    )}
                    {PRIVATE_EVENT_TYPES.includes(n.type) && inviteStart(n) && (
                      <div data-invitation-when style={{ fontSize: "12.5px", color: COLORS.inkSoft, marginTop: "2px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{formatReminderWhen(inviteStart(n))}</div>
                    )}
                    {clubInfo && (
                      <div style={{ fontSize: "12px", color: clubInfo.strong ? COLORS.amber : COLORS.inkSoft, marginTop: "6px", fontWeight: 600 }}>{clubInfo.text}</div>
                    )}
                    {checkersInfo && <div style={{ fontSize: "12px", color: checkersState === "gone" ? COLORS.inkSoft : COLORS.amber, marginTop: "6px", fontWeight: 600 }}>{checkersInfo}</div>}
                    {responded && !isGameInvite(n.type) && (
                      <div style={{ fontSize: "12px", color: COLORS.amber, marginTop: "6px", fontWeight: 600 }}>
                        {n.type === "salon_invite"
                          ? responded === "accepted"
                            ? "Tu as rejoint le salon."
                            : "Tu as décliné l'invitation."
                          : responded === "accepted"
                          ? "Acceptée"
                          : "Déclinée"}
                      </div>
                    )}
                  </span>
                  {!n.read && <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: COLORS.amber, flexShrink: 0 }} />}
                </>
              );

              if (clubState) {
                // Invitation à un BibaClub encore actionnable ou venant d'être traitée : boutons dans le fil,
                // et accès au club (toucher le texte, ou « Voir le club » / « Ouvrir le club »).
                const canOpen = !!(n.entityId && onOpenClub);
                const linkStyle = { background: "none", border: "none", padding: "4px 0", fontWeight: 700, fontSize: "13px", color: COLORS.amber, cursor: "pointer", textAlign: "left" };
                const primary = { flex: 1, background: COLORS.amber, border: "none", borderRadius: "8px", padding: "8px 12px", fontWeight: 700, fontSize: "13px", color: COLORS.paper, cursor: clubBusy ? "not-allowed" : "pointer", opacity: clubBusy ? 0.6 : 1 };
                const secondary = { flex: 1, background: "none", border: `2px solid ${COLORS.paperAlt}`, borderRadius: "8px", padding: "8px 12px", fontWeight: 700, fontSize: "13px", color: COLORS.inkSoft, cursor: clubBusy ? "not-allowed" : "pointer", opacity: clubBusy ? 0.6 : 1 };
                return (
                  <div
                    key={n.id}
                    style={{ display: "flex", flexDirection: "column", gap: "10px", width: "100%", boxSizing: "border-box", borderBottom: `1px solid ${COLORS.paperAlt}`, padding: "14px", color: COLORS.ink }}
                  >
                    <div
                      onClick={clubState !== "declined" ? () => handleClick(n) : undefined}
                      style={{ display: "flex", alignItems: "center", gap: "12px", cursor: clubState !== "declined" && canOpen ? "pointer" : "default", opacity: n.read ? 0.85 : 1 }}
                    >
                      {content}
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: "6px", paddingLeft: "52px" }}>
                      {clubState === "pending" && (
                        <div style={{ display: "flex", gap: "8px" }}>
                          <button onClick={() => respondClubInvite(n, true)} disabled={clubBusy} style={primary}>
                            Accepter
                          </button>
                          <button onClick={() => respondClubInvite(n, false)} disabled={clubBusy} style={secondary}>
                            Refuser
                          </button>
                        </div>
                      )}
                      {clubState === "declined" && (
                        <button onClick={() => reopenClubInvite(n)} disabled={clubBusy} style={{ ...secondary, flex: "none", alignSelf: "flex-start" }}>
                          Changer d'avis
                        </button>
                      )}
                      {clubState === "joined" && canOpen && (
                        <button onClick={() => onOpenClub(n.entityId)} style={{ ...primary, flex: "none", alignSelf: "flex-start" }}>
                          Ouvrir le club
                        </button>
                      )}
                      {(clubState === "pending" || clubState === "requested") && canOpen && (
                        <button onClick={() => onOpenClub(n.entityId)} style={linkStyle}>
                          Voir le club
                        </button>
                      )}
                      {clubInvErrors[n.id] && <p style={{ fontSize: "11.5px", color: "#FF3B3B", margin: 0 }}>{clubInvErrors[n.id]}</p>}
                    </div>
                  </div>
                );
              }

              if (checkersState === "pending") {
                return (
                  <div
                    key={n.id}
                    data-checkers-invitation-row
                    style={{ display: "flex", flexDirection: "column", gap: "10px", width: "100%", boxSizing: "border-box", borderBottom: `1px solid ${COLORS.paperAlt}`, padding: "14px", color: COLORS.ink }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>{content}</div>
                    <div style={{ display: "flex", flexDirection: "column", gap: "6px", paddingLeft: "52px" }}>
                      <div style={{ display: "flex", gap: "8px" }}>
                        <button
                          data-checkers-invitation="accept"
                          onClick={() => respondCheckers(n, true)}
                          disabled={busyId === n.id}
                          style={{ flex: 1, background: COLORS.amber, border: "none", borderRadius: "8px", padding: "8px 12px", fontWeight: 700, fontSize: "13px", color: COLORS.paper, cursor: busyId === n.id ? "not-allowed" : "pointer", opacity: busyId === n.id ? 0.6 : 1 }}
                        >
                          Accepter
                        </button>
                        <button
                          data-checkers-invitation="decline"
                          onClick={() => respondCheckers(n, false)}
                          disabled={busyId === n.id}
                          style={{ flex: 1, background: "none", border: `2px solid ${COLORS.paperAlt}`, borderRadius: "8px", padding: "8px 12px", fontWeight: 700, fontSize: "13px", color: COLORS.inkSoft, cursor: busyId === n.id ? "not-allowed" : "pointer", opacity: busyId === n.id ? 0.6 : 1 }}
                        >
                          Refuser
                        </button>
                      </div>
                      {checkersErrors[n.id] && <p style={{ fontSize: "11.5px", color: "#FF3B3B", margin: 0 }}>{checkersErrors[n.id]}</p>}
                    </div>
                  </div>
                );
              }

              if (isActionable && !responded) {
                const respond = n.type === "bibax_request" ? respondBibax : respondSalonInvite;
                return (
                  <div
                    key={n.id}
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: "10px",
                      width: "100%",
                      boxSizing: "border-box",
                      borderBottom: `1px solid ${COLORS.paperAlt}`,
                      padding: "14px",
                      color: COLORS.ink,
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>{content}</div>
                    <div style={{ display: "flex", gap: "8px", paddingLeft: "52px" }}>
                      <button
                        onClick={() => respond(n, true)}
                        disabled={busyId === n.id}
                        style={{ flex: 1, background: COLORS.amber, border: "none", borderRadius: "8px", padding: "8px 12px", fontWeight: 700, fontSize: "13px", color: COLORS.paper, cursor: "pointer" }}
                      >
                        Rejoindre
                      </button>
                      <button
                        onClick={() => respond(n, false)}
                        disabled={busyId === n.id}
                        style={{ flex: 1, background: "none", border: `2px solid ${COLORS.paperAlt}`, borderRadius: "8px", padding: "8px 12px", fontWeight: 700, fontSize: "13px", color: COLORS.inkSoft, cursor: "pointer" }}
                      >
                        Décliner
                      </button>
                    </div>
                  </div>
                );
              }

              // Un div plutôt qu'un bouton : le rond de profil est lui-même un bouton, et
              // imbriquer deux boutons n'est pas valide.
              return (
                <div
                  key={n.id}
                  onClick={() => handleClick(n)}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "12px",
                    width: "100%",
                    borderBottom: `1px solid ${COLORS.paperAlt}`,
                    padding: "14px",
                    textAlign: "left",
                    cursor: "pointer",
                    color: COLORS.ink,
                    opacity: n.read ? 0.7 : 1,
                    boxSizing: "border-box",
                  }}
                >
                  {content}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
