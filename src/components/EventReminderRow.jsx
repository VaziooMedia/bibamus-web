// ============================================================
// Fil de notifications : la ligne d'un rappel BibaCal (type `event_reminder`, décidé par Mehdi le 2026-12-23).
// Le serveur l'envoie quand le moment choisi dans Paramètres > Fonctionnalités > BibaCal arrive pour un événement où la personne a répondu « Rappel ».
// `previewText` = le titre de l'événement ; `postPreview` = { s : début de l'événement, h : palier atteint en heures (168, 72, 24, ou 3 pour le rappel de sécurité du SQL 31), m : mode d'heure (« day » = « Sans heure », SQL 18) } en JSON ; `entityId` = l'événement ;
// `status` = « pending » tant que la personne n'a pas tranché.
// Un événement PRIVÉ (SQL 27, décidé par Mehdi le 2026-12-25) envoie la même ligne : `entityId` commence par « pevent- », la ligne porte alors le petit cadenas gris de la liste BibaCal devant le titre ;
// les trois gestes et l'ouverture de la fiche sont les mêmes (`respond_event_reminder` répond aux deux sortes d'événement).
// Trois gestes, tant que la notification est en attente et que l'événement n'a pas commencé : On Fire ! (flamme), Sans moi (signe de la paix), Reporter (horloge, seulement s'il reste
// un palier plus court : le serveur descend d'un cran, une semaine > 3 jours > 24 heures > 3 heures (SQL 37, décidé par Mehdi le 2026-12-27) ; seul le rappel de 3 heures n'a pas de report).
// Si le prochain palier n'est pas possible (nuit, événement trop proche), le serveur répond « Plus de report possible » et la ligne l'affiche. Toucher le texte ouvre la fiche de l'événement.
// ============================================================
import React, { useState } from "react";
import { COLORS } from "../constants.js";
import { NavIcon } from "./icons.jsx";
import { parseReminderInfo, respondEventReminder, formatReminderWhen, formatReminderEventWhen } from "../data/bibaCal.js";

const ERROR_TEXT = {
  failed: "Impossible pour le moment.\nRéessaie dans un instant.",
  none: "Plus de report possible.",
  gone: "Cette notification n'est plus disponible.",
};

export function EventReminderRow({ n, timeAgo, onOpenEvent }) {
  const info = parseReminderInfo(n.postPreview);
  const [answer, setAnswer] = useState(null); // { kind: "going" | "out" | "postpone", remindAt }
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [noPostpone, setNoPostpone] = useState(false); // le serveur a répondu « Plus de report possible » : on garde On Fire ! et Nope !, sans Reporter
  const pending = n.status === "pending" && !answer && info && info.startsAt.getTime() > Date.now();
  const canPostpone = info ? info.hours > 3 && !noPostpone : false;
  const isPrivate = typeof n.entityId === "string" && n.entityId.startsWith("pevent-");

  const respond = async (kind) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    const result = await respondEventReminder(n.id, kind);
    setBusy(false);
    if (result.error) {
      setError(result.error);
      if (result.error === "none") setNoPostpone(true);
      if (result.error === "gone") setAnswer({ kind: "done" });
      return;
    }
    setAnswer({ kind, remindAt: result.remindAt });
  };

  const gestures = [
    { kind: "going", icon: "flame", label: "On Fire !" },
    { kind: "out", icon: "peace", label: "Nope !" },
    ...(canPostpone ? [{ kind: "postpone", icon: "clock", label: "Reporter" }] : []),
  ];
  const answerText = answer
    ? answer.kind === "going"
      ? "On Fire !"
      : answer.kind === "out"
      ? "Nope !"
      : answer.kind === "postpone"
      ? answer.remindAt
        ? `Rappel reporté au ${formatReminderWhen(answer.remindAt)}`
        : "Rappel reporté"
      : null
    : null;

  // L'icône du geste, devant la réponse (la même que sur le bouton) : flamme, main, horloge.
  const answerIcon = answer ? ({ going: "flame", out: "peace", postpone: "clock" })[answer.kind] || null : null;

  return (
    <div data-event-reminder={n.id} style={{ display: "flex", flexDirection: "column", gap: "10px", width: "100%", boxSizing: "border-box", borderBottom: `1px solid ${COLORS.paperAlt}`, padding: "14px", color: COLORS.ink }}>
      <div onClick={() => n.entityId && onOpenEvent && onOpenEvent(n.entityId)} style={{ display: "flex", alignItems: "center", gap: "12px", cursor: n.entityId && onOpenEvent ? "pointer" : "default", opacity: n.read && !pending ? 0.85 : 1 }}>
        <span style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "40px", height: "40px", borderRadius: "50%", background: COLORS.paperAlt, flexShrink: 0 }}>
          <NavIcon name="calendar" size={20} color={COLORS.amber} />
        </span>
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: "flex", alignItems: "flex-start", gap: isPrivate ? "5px" : 0, fontSize: "14px", fontWeight: 700 }}>
            {isPrivate && <span data-reminder-lock style={{ display: "flex", flexShrink: 0, marginTop: "2px" }}><NavIcon name="lock" size={13} color={COLORS.inkSoft} /></span>}
            <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>{n.previewText || "Événement"}</span>
          </span>
          {info && (
            <span style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "12.5px", color: COLORS.inkSoft, marginTop: "2px" }}>
              <NavIcon name="calendar" size={14} color={COLORS.inkSoft} />
              <span style={{ minWidth: 0 }}>{formatReminderEventWhen(info)}</span>
            </span>
          )}
          <span style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "12.5px", color: COLORS.ink, marginTop: "2px" }}>
            <NavIcon name="check" size={14} color={COLORS.amber} />
            <span style={{ minWidth: 0 }}>
              Tu en es ?! <span style={{ color: COLORS.inkSoft }}>· {timeAgo(n.createdAt)}</span>
            </span>
          </span>
        </span>
        {!n.read && pending && <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: COLORS.amber, flexShrink: 0 }} />}
      </div>
      {pending && (
        <div style={{ display: "flex", gap: "6px", paddingLeft: "52px" }}>
          {gestures.map((g) => (
            <button
              key={g.kind}
              data-reminder-gesture={g.kind}
              onClick={() => respond(g.kind)}
              disabled={busy}
              style={{ flex: "1 1 0", minWidth: 0, display: "flex", alignItems: "center", justifyContent: "center", gap: "6px", background: "none", border: `2px solid ${COLORS.paperAlt}`, borderRadius: "10px", padding: "7px 4px", cursor: busy ? "not-allowed" : "pointer", color: COLORS.ink, fontWeight: 700, fontSize: "12px", whiteSpace: "nowrap" }}
            >
              <NavIcon name={g.icon} size={16} color={COLORS.inkSoft} />
              {g.label}
            </button>
          ))}
        </div>
      )}
      {answerText && (
        <div data-reminder-answer style={{ paddingLeft: "52px", display: "flex", alignItems: "center", gap: "6px", fontSize: "12px", color: COLORS.amber, fontWeight: 600 }}>
          {answerIcon && <NavIcon name={answerIcon} size={14} color={COLORS.amber} />}
          <span style={{ minWidth: 0 }}>{answerText}</span>
        </div>
      )}
      {error && (
        <div data-reminder-error style={{ paddingLeft: "52px", fontSize: "11.5px", color: "#FF3B3B", whiteSpace: "pre-line" }}>
          {ERROR_TEXT[error] || ERROR_TEXT.failed}
        </div>
      )}
    </div>
  );
}
