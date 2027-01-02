// ============================================================
// BibaMeet : proposer un verre (le rond « + » de la page, demandé par Mehdi le 2027-01-02, voir docs/BIBAMEET.md).
// Une fenêtre plein écran posée sur la page (comme la fiche d'une proposition) : le lieu (recherché dans BibAtlas, comme pour un événement privé),
// le jour et l'heure (dans les jours à venir permis par la Gestion, 10 au départ ; un avertissement, jamais un blocage, si le lieu est fermé à ce moment d'après les horaires de Google),
// l'intention (seulement si la personne en a activé plusieurs), les places (1 à 3, pas pour un Rencard), « Sans alcool » (décoché d'avance : tout est possible),
// et un mot de 140 signes au plus. Tout passe par `meet_create_proposal` ; le serveur refuse ce qui ne va pas (codes traduits dans src/data/bibaMeet.js).
// ============================================================
import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { COLORS } from "../constants.js";
import { NavIcon } from "./icons.jsx";
import { PageHeader, PageFooterNav, PrimaryButton, BlockTitle, EntityAvatar } from "./ui.jsx";
import { DateField, CalendarPanel } from "./DatePicker.jsx";
import { venuePillStyle } from "./PillTabs.jsx";
import { notify } from "./MessageToast.jsx";
import { searchVenues, loadEstablishmentOpeningHours } from "../data/sharedDirectories.js";
import { brusselsDateTime, todayInputDate, dayKey } from "../data/bibaCal.js";
import { isOpenNowFromDays } from "../openingHoursNow.js";
import { createMeetProposal, meetErrorText, MEET_INTENTS, MEET_LIMITS_DEFAULT, MEET_NOTE_MAX, MEET_SEATS_MAX } from "../data/bibaMeet.js";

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
// Un champ de date ou d'heure : de la largeur de son contenu, deux par ligne (la ligne tient à 340 px).
// (bordure en trois propriétés : le champ du jour change borderColor quand le calendrier est ouvert, sans mélanger avec le raccourci « border ».)
const { border: _border, ...fieldBase } = fieldStyle;
const dateTimeStyle = { ...fieldBase, borderWidth: "2px", borderStyle: "solid", borderColor: COLORS.paperAlt, width: "auto", minWidth: 0, flex: "0 1 auto", padding: "12px 10px", colorScheme: "dark" };
const blockStyle = { marginBottom: "22px" };

// L'avertissement « lieu fermé » : le lieu est fermé pour de bon ou pour un temps, ou ses horaires (Google) disent fermé à ce moment. Jamais un blocage ; on ne sait pas : rien.
function closedAt(hours, when) {
  if (!hours || hours.status === "ERROR" || hours.status === "LINK_REQUIRED" || hours.status === "LINK_INVALID") return false;
  if (hours.closedPermanently || hours.closedTemporarily) return true;
  return isOpenNowFromDays(hours.days, when, { timeZone: hours.timeZone, utcOffsetMinutes: hours.utcOffsetMinutes }) === false;
}

// `horizonDays` : le nombre de jours à l'avance permis, réglé dans la Gestion.
export function BibaMeetPropose({ intents, defaultIntent, horizonDays = MEET_LIMITS_DEFAULT.horizonDays, onClose, onCreated }) {
  const myIntents = MEET_INTENTS.filter((i) => intents.includes(i.key));
  const [venue, setVenue] = useState(null);
  const [placeText, setPlaceText] = useState("");
  const [suggestions, setSuggestions] = useState([]);
  const [date, setDate] = useState(todayInputDate());
  const [time, setTime] = useState("");
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [intent, setIntent] = useState(myIntents.some((i) => i.key === defaultIntent) ? defaultIntent : myIntents.length ? myIntents[0].key : null);
  const [seats, setSeats] = useState(1);
  const [noAlcohol, setNoAlcohol] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [hours, setHours] = useState(null);

  // La recherche dans BibAtlas, 0,3 s après la dernière frappe (rien tant qu'un lieu est choisi ou que le champ est presque vide).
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

  // Les horaires de Google du lieu choisi (pour l'avertissement), lus une fois par lieu.
  useEffect(() => {
    setHours(null);
    if (!venue || !venue.googlePlaceId) return undefined;
    let alive = true;
    loadEstablishmentOpeningHours(venue.googlePlaceId).then((h) => {
      if (alive) setHours(h);
    });
    return () => {
      alive = false;
    };
  }, [venue]);

  const today = todayInputDate();
  const lastDay = dayKey(new Date(Date.now() + horizonDays * 24 * 60 * 60 * 1000));
  const startsAt = brusselsDateTime(date, time);
  const now = Date.now();
  const inPast = !!startsAt && startsAt.getTime() <= now;
  const tooFar = !!startsAt && startsAt.getTime() > now + horizonDays * 24 * 60 * 60 * 1000;
  const timeOk = !!startsAt && !inPast && !tooFar;
  const warnClosed = !!venue && timeOk && closedAt(hours, startsAt);
  const ready = !!venue && timeOk && !!intent && !busy;

  const submit = async () => {
    if (!ready) return;
    setBusy(true);
    const result = await createMeetProposal({ venueId: venue.id, startsAt, intent, noAlcohol, note, seats });
    setBusy(false);
    if (result.error) {
      notify(meetErrorText(result.error, "proposing"), "error");
      if (result.error === "meet_venue_invalid") {
        setVenue(null);
        setPlaceText("");
      }
      return;
    }
    onCreated(result.id);
  };

  const pillGroup = (title, key, options, selected, onPick, dataKey) => (
    <div style={blockStyle}>
      <BlockTitle>{title}</BlockTitle>
      <div role="group" aria-label={title} style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
        {options.map((o) => (
          <button key={o.key} type="button" data-meet-pick={`${dataKey}:${o.key}`} aria-pressed={selected === o.key} onClick={() => onPick(o.key)} style={venuePillStyle(selected === o.key)}>
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );

  return createPortal(
    <div
      role="dialog"
      aria-label="Proposer un verre"
      data-meet-propose
      onClick={(e) => e.stopPropagation()}
      style={{ position: "fixed", inset: 0, zIndex: 3000, background: COLORS.paper, color: COLORS.ink, overflowY: "auto", overscrollBehavior: "contain", display: "flex", justifyContent: "center", fontFamily: "'Work Sans', sans-serif" }}
    >
      <div style={{ width: "100%", maxWidth: "480px", minHeight: "100%", display: "flex", flexDirection: "column", paddingTop: "env(safe-area-inset-top, 0px)" }}>
        <div style={{ padding: "8px 20px 28px", display: "flex", flexDirection: "column", flex: 1 }}>
          <PageHeader onBack={onClose} />
          <h1 style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "22px", lineHeight: 1.15, margin: "4px 0 20px" }}>Proposer un verre</h1>

          <div style={blockStyle}>
            <BlockTitle>Lieu</BlockTitle>
            {venue ? (
              <div data-meet-venue-chosen style={{ display: "flex", alignItems: "center", gap: "10px", background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "12px", padding: "8px 10px" }}>
                <EntityAvatar photoUrl={venue.profilePhotoUrl} photoEmoji={venue.avatarEmoji} size={36} />
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: "block", fontSize: "14px", fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{venue.name}</span>
                  {venue.city && <span style={{ display: "block", fontSize: "12px", color: COLORS.inkSoft }}>{venue.city}</span>}
                </span>
                <button type="button" data-meet-venue-clear title="Changer de lieu" aria-label="Changer de lieu" onClick={() => { setVenue(null); setPlaceText(""); }} style={{ background: "none", border: "none", cursor: "pointer", padding: "6px", display: "flex" }}>
                  <NavIcon name="x" size={16} color={COLORS.inkSoft} />
                </button>
              </div>
            ) : (
              <div>
                <input data-meet-venue-search aria-label="Lieu" value={placeText} maxLength={80} onChange={(e) => setPlaceText(e.target.value)} style={fieldStyle} />
                {suggestions.length > 0 && (
                  <div data-meet-suggestions style={{ marginTop: "6px", background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "12px", overflow: "hidden" }}>
                    {suggestions.map((v, i) => (
                      <button
                        key={v.id}
                        type="button"
                        data-meet-suggestion={v.id}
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
          </div>

          <div style={blockStyle}>
            <BlockTitle>Quand</BlockTitle>
            <div style={{ display: "flex", gap: "10px", marginBottom: calendarOpen ? "8px" : 0 }}>
              <DateField id="meet-date" dataKey="meet-date" ariaLabel="Jour" value={date} open={calendarOpen} onToggle={() => setCalendarOpen((o) => !o)} style={dateTimeStyle} />
              <input data-meet-propose-time type="time" aria-label="Heure" value={time} onChange={(e) => setTime(e.target.value)} style={dateTimeStyle} />
            </div>
            {calendarOpen && <CalendarPanel label="Jour" value={date} min={today} max={lastDay} today={today} onPick={(k) => { setDate(k); setCalendarOpen(false); }} />}
            {(inPast || tooFar) && (
              <p data-meet-time-error style={{ margin: "8px 0 0", fontSize: "12.5px", color: COLORS.alert, whiteSpace: "pre-line" }}>
                {inPast ? "Choisis un moment à venir." : meetErrorText("meet_time_invalid")}
              </p>
            )}
            {warnClosed && (
              <p data-meet-closed style={{ margin: "10px 0 0", display: "flex", alignItems: "flex-start", gap: "8px", fontSize: "12.5px", lineHeight: 1.4, color: COLORS.ink, whiteSpace: "pre-line" }}>
                <span style={{ display: "flex", flexShrink: 0, paddingTop: "1px" }}>
                  <NavIcon name="alert-triangle" size={15} color={COLORS.pinkFluo} />
                </span>
                {"Ce lieu est fermé\nà ce moment."}
              </p>
            )}
          </div>

          {myIntents.length > 1 && pillGroup("Intention", "intent", myIntents, intent, (k) => { setIntent(k); if (k === "rencard") setSeats(1); }, "intent")}

          {intent !== "rencard" &&
            pillGroup("Places", "seats", Array.from({ length: MEET_SEATS_MAX }, (_, i) => ({ key: i + 1, label: String(i + 1) })), seats, setSeats, "seats")}

          <button
            type="button"
            role="checkbox"
            aria-checked={noAlcohol}
            data-meet-propose-noalcohol
            onClick={() => setNoAlcohol((v) => !v)}
            style={{ display: "flex", alignItems: "center", gap: "11px", background: "none", border: "none", padding: 0, margin: "0 0 22px", font: "inherit", color: COLORS.ink, textAlign: "left", cursor: "pointer", alignSelf: "flex-start" }}
          >
            <span style={{ width: "22px", height: "22px", boxSizing: "border-box", borderRadius: "6px", border: `2px solid ${noAlcohol ? COLORS.amber : COLORS.inkSoft}`, background: noAlcohol ? COLORS.amber : "transparent", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
              {noAlcohol && <NavIcon name="check" size={14} color={COLORS.paper} />}
            </span>
            <span style={{ fontSize: "14.5px" }}>Sans alcool</span>
          </button>

          <div style={blockStyle}>
            <BlockTitle>Un mot (facultatif)</BlockTitle>
            <textarea data-meet-propose-note aria-label="Un mot" rows={3} value={note} maxLength={MEET_NOTE_MAX} onChange={(e) => setNote(e.target.value)} style={{ ...fieldStyle, resize: "none", lineHeight: 1.4 }} />
          </div>

          <div style={{ display: "flex", justifyContent: "center", marginTop: "auto" }}>
            <PrimaryButton withCheck disabled={!ready} onClick={submit}>Proposer</PrimaryButton>
          </div>
          <PageFooterNav onBack={onClose} />
        </div>
      </div>
    </div>,
    document.body
  );
}
