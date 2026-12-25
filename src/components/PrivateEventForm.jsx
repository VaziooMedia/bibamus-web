// ============================================================
// BibaCal : créer un événement privé (décidé par Mehdi le 2026-12-24 ; cadrage : docs/BIBACAL-EVENEMENTS-PRIVES.md, SQL 23).
// Une surcouche plein écran par-dessus BibaCal, comme la fiche d'un événement. Champs : Titre, Date, Début, Fin (facultative), Lieu (un Lieu de BibAtlas
// ou un texte libre, facultatif), Invités (facultatif : ses Bibax confirmés, SQL 24), Description (facultative). Pas d'image pour l'instant (SQL 26).
// Les heures se lisent à l'heure de Bruxelles. Une fin avant ou égale au début veut dire « le lendemain » (une soirée qui finit après minuit).
// ============================================================
import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { COLORS } from "../constants.js";
import { NavIcon } from "./icons.jsx";
import { PageHeader, PrimaryButton, EntityAvatar } from "./ui.jsx";
import { searchVenues } from "../data/sharedDirectories.js";
import { PRIVATE_EVENT_LIMITS, brusselsDateTime, todayInputDate, createPrivateEvent, inviteToPrivateEvent } from "../data/bibaCal.js";
import { PrivateEventInvitePicker } from "./PrivateEventInvitePicker.jsx";

const fieldStyle = {
  width: "100%",
  boxSizing: "border-box",
  padding: "12px 14px",
  borderRadius: "12px",
  border: `2px solid ${COLORS.paperAlt}`,
  background: COLORS.surface,
  color: COLORS.ink,
  fontSize: "16px",
  fontFamily: "inherit",
};
const labelStyle = { display: "block", fontSize: "13px", fontWeight: 600, color: COLORS.inkSoft, margin: "0 0 6px" };

const ERRORS = {
  ended: "Cet événement est déjà terminé.\nChoisis une date à venir.",
  limit: "Tu as déjà 20 événements à venir.\nAttends qu'un événement se termine.",
  venue: "Ce lieu n'est plus disponible.\nChoisis-en un autre.",
  login: "Connecte-toi pour créer un événement.",
  failed: "Impossible pour le moment.\nRéessaie dans un instant.",
};

// Le lendemain d'une date « AAAA-MM-JJ » (calcul sur le calendrier, sans heure).
const nextDay = (dateText) => {
  const [y, m, d] = dateText.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10);
};

// `onCreated(id, { inviteFailed })` : l'événement est créé (l'écran se ferme tout seul après l'appel) ; `inviteFailed` vaut vrai si les invitations choisies n'ont pas pu partir
// (l'événement existe quand même : on peut inviter depuis sa fiche). Création et invitations sont deux appels au serveur (SQL 24).
export function PrivateEventForm({ onClose, onCreated }) {
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(todayInputDate());
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [description, setDescription] = useState("");
  // Le lieu : le texte tapé, et (une fois choisi dans la liste) le Lieu de BibAtlas, qui remplace le texte.
  const [placeText, setPlaceText] = useState("");
  const [venue, setVenue] = useState(null);
  const [suggestions, setSuggestions] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  // Les Bibax invités (facultatif) : { userId, name, lastName, avatarUrl }, choisis dans l'écran de sélection.
  const [invitees, setInvitees] = useState([]);
  const [picking, setPicking] = useState(false);

  // La recherche dans BibAtlas, 0,3 s après la dernière frappe (rien tant qu'un Lieu est choisi ou que le champ est vide).
  useEffect(() => {
    const q = placeText.trim();
    if (venue || q.length < 2) {
      setSuggestions([]);
      return undefined;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      searchVenues(q, 6).then((found) => {
        if (!cancelled) setSuggestions(found.slice(0, 6));
      });
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [placeText, venue]);

  const startsAt = brusselsDateTime(date, start);
  let endsAt = null;
  if (startsAt && end) {
    endsAt = brusselsDateTime(date, end);
    if (endsAt && endsAt <= startsAt) endsAt = brusselsDateTime(nextDay(date), end);
  }
  const ready = title.trim().length > 0 && !!startsAt && !busy;

  const submit = async () => {
    if (!ready) return;
    if ((endsAt || new Date(startsAt.getTime() + 6 * 60 * 60 * 1000)) <= new Date()) {
      setError(ERRORS.ended);
      return;
    }
    setBusy(true);
    setError(null);
    const result = await createPrivateEvent({
      title: title.trim(),
      description: description.trim(),
      startsAt,
      endsAt,
      venueId: venue ? venue.id : null,
      placeText: venue ? "" : placeText.trim(),
    });
    setBusy(false);
    if (result.error) {
      setError(ERRORS[result.error] || ERRORS.failed);
      return;
    }
    let inviteFailed = false;
    if (invitees.length > 0) {
      const invited = await inviteToPrivateEvent(result.id, invitees.map((p) => p.userId));
      inviteFailed = !!invited.error;
    }
    onCreated(result.id, { inviteFailed });
  };

  return createPortal(
    <div
      role="dialog"
      aria-label="Nouvel événement privé"
      data-private-event-form
      onClick={(e) => e.stopPropagation()}
      style={{ position: "fixed", inset: 0, zIndex: 3000, background: COLORS.paper, color: COLORS.ink, overflowY: "auto", overscrollBehavior: "contain", display: "flex", justifyContent: "center", fontFamily: "'Work Sans', sans-serif" }}
    >
      <div style={{ width: "100%", maxWidth: "480px", minHeight: "100%", display: "flex", flexDirection: "column", paddingTop: "env(safe-area-inset-top, 0px)" }}>
        <div style={{ padding: "8px 20px 28px", display: "flex", flexDirection: "column", flex: 1 }}>
          <PageHeader onBack={onClose} />
          <h1 style={{ display: "flex", alignItems: "center", gap: "8px", fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "22px", lineHeight: 1.15, margin: "4px 0 18px" }}>
            <NavIcon name="lock" size={20} color={COLORS.amber} />
            Événement privé
          </h1>

          <label style={labelStyle} htmlFor="pev-title">Titre</label>
          <input id="pev-title" data-pev="title" value={title} maxLength={PRIVATE_EVENT_LIMITS.title} onChange={(e) => setTitle(e.target.value)} style={{ ...fieldStyle, marginBottom: "16px" }} />

          <label style={labelStyle} htmlFor="pev-date">Date</label>
          <input id="pev-date" data-pev="date" type="date" value={date} onChange={(e) => setDate(e.target.value)} style={{ ...fieldStyle, width: "auto", minWidth: "170px", maxWidth: "100%", alignSelf: "flex-start", colorScheme: "dark", marginBottom: "16px" }} />

          <div style={{ display: "flex", gap: "12px", marginBottom: "16px" }}>
            <div>
              <label style={labelStyle} htmlFor="pev-start">Début</label>
              <input id="pev-start" data-pev="start" type="time" value={start} onChange={(e) => setStart(e.target.value)} style={{ ...fieldStyle, width: "auto", minWidth: "120px", colorScheme: "dark" }} />
            </div>
            <div>
              <label style={labelStyle} htmlFor="pev-end">Fin (facultatif)</label>
              <input id="pev-end" data-pev="end" type="time" value={end} onChange={(e) => setEnd(e.target.value)} style={{ ...fieldStyle, width: "auto", minWidth: "120px", colorScheme: "dark" }} />
            </div>
          </div>

          <label style={labelStyle} htmlFor="pev-place">Lieu (facultatif)</label>
          {venue ? (
            <div data-pev="venue" style={{ display: "flex", alignItems: "center", gap: "10px", background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "12px", padding: "8px 10px", marginBottom: "16px" }}>
              <EntityAvatar photoUrl={venue.profilePhotoUrl} photoEmoji={venue.avatarEmoji} size={36} />
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: "block", fontSize: "14px", fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{venue.name}</span>
                {venue.city && <span style={{ display: "block", fontSize: "12px", color: COLORS.inkSoft }}>{venue.city}</span>}
              </span>
              <button type="button" data-pev="venue-clear" title="Retirer le lieu" aria-label="Retirer le lieu" onClick={() => { setVenue(null); setPlaceText(""); }} style={{ background: "none", border: "none", cursor: "pointer", padding: "6px", display: "flex" }}>
                <NavIcon name="x" size={16} color={COLORS.inkSoft} />
              </button>
            </div>
          ) : (
            <div style={{ marginBottom: "16px" }}>
              <input id="pev-place" data-pev="place" value={placeText} maxLength={PRIVATE_EVENT_LIMITS.place} onChange={(e) => setPlaceText(e.target.value)} style={fieldStyle} />
              {suggestions.length > 0 && (
                <div data-pev="suggestions" style={{ marginTop: "6px", background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "12px", overflow: "hidden" }}>
                  {suggestions.map((v, i) => (
                    <button
                      key={v.id}
                      type="button"
                      data-pev-suggestion={v.id}
                      onClick={() => { setVenue(v); setSuggestions([]); }}
                      style={{ display: "flex", alignItems: "center", gap: "10px", width: "100%", background: "none", border: "none", borderTop: i === 0 ? "none" : `1px solid ${COLORS.paperAlt}`, padding: "8px 10px", textAlign: "left", cursor: "pointer", color: COLORS.ink }}
                    >
                      <EntityAvatar photoUrl={v.profilePhotoUrl} photoEmoji={v.avatarEmoji} size={32} />
                      <span style={{ flex: 1, minWidth: 0 }}>
                        <span style={{ display: "block", fontSize: "13.5px", fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{v.name}</span>
                        {v.city && <span style={{ display: "block", fontSize: "11.5px", color: COLORS.inkSoft }}>{v.city}</span>}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <span style={labelStyle}>Invités (facultatif)</span>
          <button
            type="button"
            data-pev="invitees"
            onClick={() => setPicking(true)}
            style={{ ...fieldStyle, display: "flex", alignItems: "center", gap: "10px", textAlign: "left", cursor: "pointer", marginBottom: "16px" }}
          >
            {invitees.length === 0 ? (
              <>
                <NavIcon name="plus" size={16} color={COLORS.amber} />
                <span style={{ flex: 1, fontSize: "15px", fontWeight: 600 }}>Ajouter des Bibax</span>
              </>
            ) : (
              <>
                <span style={{ display: "flex", alignItems: "center", paddingLeft: "7px" }}>
                  {invitees.slice(0, 5).map((p) => (
                    <span key={p.userId} style={{ marginLeft: "-7px", display: "flex", borderRadius: "50%", boxShadow: `0 0 0 2px ${COLORS.surface}` }}>
                      <EntityAvatar photoUrl={p.avatarUrl} photoEmoji={null} size={28} />
                    </span>
                  ))}
                </span>
                <span data-pev="invitees-count" style={{ flex: 1, minWidth: 0, fontSize: "15px", fontWeight: 600 }}>{invitees.length === 1 ? "1 Bibax" : `${invitees.length} Bibax`}</span>
              </>
            )}
            <NavIcon name="chevron-right" size={14} color={COLORS.inkSoft} />
          </button>

          <label style={labelStyle} htmlFor="pev-description">Description (facultatif)</label>
          <textarea id="pev-description" data-pev="description" rows={4} value={description} maxLength={PRIVATE_EVENT_LIMITS.description} onChange={(e) => setDescription(e.target.value)} style={{ ...fieldStyle, resize: "none", lineHeight: 1.4, marginBottom: "20px" }} />

          {error && <p data-pev="error" style={{ whiteSpace: "pre-line", fontSize: "13px", color: COLORS.alert, margin: "0 0 10px" }}>{error}</p>}
          <PrimaryButton onClick={submit} disabled={!ready} style={{ width: "100%" }}>
            {busy ? "Création..." : "Créer"}
          </PrimaryButton>
        </div>
      </div>
      {picking && (
        <PrivateEventInvitePicker
          confirmLabel="Valider"
          initialSelected={invitees}
          onClose={() => setPicking(false)}
          onConfirm={(people) => {
            setInvitees(people);
            setPicking(false);
          }}
        />
      )}
    </div>,
    document.body
  );
}
