// ============================================================
// BibaMeet : les lignes d'alertes du centre de notifications (demandé par Mehdi le 2027-01-02, voir docs/BIBAMEET.md).
// Dix types, écrits par le serveur (`_meet_notify`) : une ligne avec la personne (photo et prénom seulement, jamais de fiche ni de nom de famille : BibaMeet ne montre que le prénom) pour
// meet_request, meet_left, meet_accepted, meet_cancelled, meet_arrived, meet_trust, meet_done ; une ligne sans personne (un petit rond) pour meet_reminder, meet_hidden, meet_restored.
// `previewText` = le lieu, `postPreview` = JSON { s : début du verre, i : intention, w : les autres (meet_trust) }.
// Y toucher ouvre « Mes propositions » sur la bonne carte, sauf pour un Bibax de confiance (meet_trust, meet_done) : il n'est pas dans la rencontre, la ligne se lit seulement.
// ============================================================
import React from "react";
import { COLORS } from "../constants.js";
import { NavIcon } from "./icons.jsx";
import { EntityAvatar } from "./ui.jsx";
import { MEET_NOTIFICATION_OPENABLE, parseMeetNotificationInfo, meetWhen } from "../data/bibaMeet.js";

// Ce qui suit le prénom. Le « accepté » s'accorde au genre de la personne qui lit (comme le tag de Story).
const PERSON_LABELS = (myGender) => ({
  meet_request: "est partant pour ton verre",
  meet_left: "ne peut plus venir à ton verre",
  meet_accepted: `t'a ${myGender === "female" ? "acceptée" : "accepté"} pour un verre`,
  meet_cancelled: "a annulé le verre",
  meet_arrived: "vient d'arriver",
  meet_trust: "a rendez-vous",
  meet_done: "dit que tout s'est bien passé",
});

const rowStyle = (clickable, read) => ({
  display: "flex",
  alignItems: "center",
  gap: "12px",
  width: "100%",
  borderBottom: `1px solid ${COLORS.paperAlt}`,
  padding: "14px",
  textAlign: "left",
  cursor: clickable ? "pointer" : "default",
  color: COLORS.ink,
  opacity: read ? 0.85 : 1,
  boxSizing: "border-box",
});

const Round = ({ name, color }) => (
  <span style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "40px", height: "40px", borderRadius: "50%", background: COLORS.paperAlt, flexShrink: 0 }}>
    <NavIcon name={name} size={name === "lock" ? 19 : 20} color={color} />
  </span>
);

export function BibaMeetNotificationRow({ n, timeAgo, myGender, onOpenMeet }) {
  const info = parseMeetNotificationInfo(n.postPreview);
  const clickable = MEET_NOTIFICATION_OPENABLE.includes(n.type) && !!n.entityId && !!onOpenMeet;
  const venue = <strong>{`« ${n.previewText || "…"} »`}</strong>;
  const withPerson = n.type in PERSON_LABELS(myGender);

  let lead;
  let leading;
  if (withPerson) {
    leading = <EntityAvatar photoUrl={n.actorAvatarUrl} size={40} />;
    lead = (
      <>
        <strong data-meet-notif-who>{n.actorName || "Quelqu'un"}</strong> {PERSON_LABELS(myGender)[n.type]}
      </>
    );
  } else if (n.type === "meet_reminder") {
    leading = <Round name="calendar" color={COLORS.amber} />;
    lead = "Ton verre commence bientôt";
  } else if (n.type === "meet_hidden") {
    leading = <Round name="lock" color={COLORS.pinkFluo} />;
    lead = <>Ta proposition à {venue} est masquée par la modération.</>;
  } else {
    leading = <Round name="lock" color={COLORS.amber} />;
    lead = <>Ta proposition à {venue} est de nouveau visible.</>;
  }
  const showVenue = withPerson || n.type === "meet_reminder";

  return (
    <div data-meet-notif={n.type} data-meet-notif-id={n.id} onClick={clickable ? () => onOpenMeet(n.entityId, n.type) : undefined} style={rowStyle(clickable, n.read)}>
      {leading}
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: "block", fontSize: "14px", overflowWrap: "anywhere" }}>{lead}</span>
        <div style={{ fontSize: "12px", color: COLORS.inkSoft, marginTop: "2px" }}>{timeAgo(n.createdAt)}</div>
        {showVenue && n.previewText && (
          <div data-meet-notif-venue style={{ fontSize: "12.5px", color: COLORS.ink, marginTop: "4px", fontStyle: "italic", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{`« ${n.previewText} »`}</div>
        )}
        {info.startsAt && (
          <div data-meet-notif-when style={{ fontSize: "12.5px", color: COLORS.inkSoft, marginTop: "2px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{meetWhen(info.startsAt)}</div>
        )}
        {n.type === "meet_trust" && info.others && (
          <div data-meet-notif-others style={{ fontSize: "12.5px", color: COLORS.inkSoft, marginTop: "2px", overflowWrap: "anywhere" }}>{`Avec ${info.others}`}</div>
        )}
      </span>
      {!n.read && <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: COLORS.amber, flexShrink: 0 }} />}
    </div>
  );
}
