// ============================================================
// Bloc « Prochains événements » de la fiche d'un lieu (onglet Infos, sous les horaires).
//
// Décidé par Mehdi le 2026-11-21 : il ne s'affiche QUE s'il y a au moins un événement à venir (pas de case « Bientôt disponible »).
// Chaque ligne : la date (le jour en gros, le mois dessous), le titre, puis l'heure (ou « En cours » ; « Toute la journée »… sans heures) et les catégories.
// Toucher une ligne ouvre la fiche de l'événement, la même que dans BibaCal (participation comprise) ; depuis cette fiche, « le lieu » est la page où l'on est déjà.
// Les 5 premiers sont montrés ; s'il y en a davantage, « Voir N autres événements » déplie le reste (20 au plus sont lus). Si la lecture échoue, rien ne s'affiche.
// ============================================================
import React, { useState, useEffect } from "react";
import { COLORS, EVENT_CATEGORIES } from "../constants.js";
import { NavIcon } from "./icons.jsx";
import { BlockTitle } from "./ui.jsx";
import { EventDetailOverlay } from "./BibaCalScreen.jsx";
import { eventCategoryNames, loadEventCategories, loadVenueUpcomingEvents, formatTime, formatDayShort, hasEndHour, timeModeText } from "../data/bibaCal.js";

const FIRST_SHOWN = 5;

// « 26 déc. » → { day: "26", month: "déc." }
function dateParts(date) {
  const [day, ...rest] = formatDayShort(date).split(" ");
  return { day, month: rest.join(" ") };
}

function VenueEventRow({ event, categoryList, now, last, onClick }) {
  const started = event.startsAt <= now;
  const categories = eventCategoryNames(event, categoryList).join(" + ");
  const { day, month } = dateParts(event.startsAt);
  return (
    <button
      type="button"
      data-venue-event={event.id}
      onClick={onClick}
      style={{ display: "flex", alignItems: "center", gap: "12px", width: "100%", background: "none", border: "none", borderBottom: last ? "none" : `1px solid ${COLORS.paperAlt}`, padding: last ? "10px 0 0" : "10px 0", textAlign: "left", cursor: "pointer", color: COLORS.ink, fontFamily: "inherit" }}
    >
      <span style={{ width: "40px", flexShrink: 0, textAlign: "center", lineHeight: 1.1 }}>
        <span style={{ display: "block", fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "20px" }}>{day}</span>
        <span style={{ display: "block", fontSize: "11px", color: COLORS.inkSoft }}>{month}</span>
      </span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: "block", fontSize: "14.5px", fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{event.title}</span>
        <span style={{ display: "block", fontSize: "12px", color: COLORS.inkSoft, marginTop: "1px", overflowWrap: "anywhere" }}>
          <span style={{ color: COLORS.amber, fontWeight: 700 }}>{!hasEndHour(event) ? timeModeText(event) : started ? "En cours" : formatTime(event.startsAt)}</span>
          {categories && ` · ${categories}`}
        </span>
      </span>
      <NavIcon name="chevron-right" size={14} color={COLORS.inkSoft} />
    </button>
  );
}

export function VenueEventsBlock({ venue }) {
  const [events, setEvents] = useState([]);
  const [categoryList, setCategoryList] = useState(EVENT_CATEGORIES);
  const [now, setNow] = useState(() => new Date());
  const [showAll, setShowAll] = useState(false);
  const [openId, setOpenId] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setEvents([]);
    setShowAll(false);
    setOpenId(null);
    (async () => {
      const res = await loadVenueUpcomingEvents(venue);
      if (cancelled || res.events.length === 0) return;
      const categories = await loadEventCategories();
      if (cancelled) return;
      setCategoryList(categories);
      setNow(new Date());
      setEvents(res.events);
    })();
    return () => { cancelled = true; };
  }, [venue.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (events.length === 0) return null;
  const shown = showAll ? events : events.slice(0, FIRST_SHOWN);
  const hidden = events.length - shown.length;
  const opened = events.find((e) => e.id === openId);
  return (
    <div data-venue-events style={{ background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "14px", padding: "16px", marginBottom: "20px" }}>
      <BlockTitle>Prochains événements</BlockTitle>
      {shown.map((e, i) => (
        <VenueEventRow key={e.id} event={e} categoryList={categoryList} now={now} last={i === shown.length - 1 && hidden === 0} onClick={() => setOpenId(e.id)} />
      ))}
      {hidden > 0 && (
        <button
          type="button"
          data-venue-events-more
          onClick={() => setShowAll(true)}
          style={{ background: "none", border: "none", padding: "10px 0 0", fontSize: "12px", fontWeight: 600, color: COLORS.inkSoft, cursor: "pointer", fontFamily: "inherit" }}
        >
          {hidden === 1 ? "Voir 1 autre événement" : `Voir ${hidden} autres événements`}
        </button>
      )}
      {opened && <EventDetailOverlay event={opened} categoryList={categoryList} now={now} onClose={() => setOpenId(null)} onOpenVenue={() => setOpenId(null)} />}
    </div>
  );
}
