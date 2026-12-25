// ============================================================
// Vue carte de BibaCal (décidé par Mehdi le 2026-12-24) : les événements de la liste, posés sur une carte.
// Une épingle par position (un lieu de BibAtlas, ou « un autre endroit »), avec un petit chiffre quand elle a plusieurs événements.
// Toucher une épingle ouvre un cadre en bas de la carte avec les événements du lieu (jour, heure, titre) ; toucher une ligne ouvre la fiche de l'événement.
// Même carte que BibaMap (react-leaflet, tuiles OpenStreetMap, épingles en goutte) ; les épingles sont vertes, l'accent de BibaCal.
// Les événements privés (ceux que je crée ou que je reçois) y sont aussi, sous « Tout » seulement, avec une épingle ROSE (décidé par Mehdi le 2026-12-25 : « change de couleur pour le privé ») ;
// un lieu qui a des événements publics ET privés porte une goutte mi-verte, mi-rose. Un événement privé loin (hors du rayon) agrandit le cadrage pour qu'on le voie (décidé par Mehdi le 2026-12-25).
// Elle montre ce que montre la liste (mêmes événements, même rayon, même catégorie ; ces filtres restent sur l'écran BibaCal), en plus étroit si l'on choisit une période
// (puces « Aujourd'hui / Ce weekend / 7 prochains jours » en haut de la carte, décidé par Mehdi le 2026-12-24 ; la liste, elle, montre toujours tout).
// Sous « + » et « − », une petite croix ramène la carte à son cadrage d'ouverture (comme le bouton de recentrage de BibAtlas).
// ============================================================
import React, { useEffect, useMemo, useRef, useState } from "react";
import { MapContainer, TileLayer, Marker, CircleMarker, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { COLORS } from "../constants.js";
import { NavIcon } from "./icons.jsx";
import { CAL_PERIODS, formatTime, formatDayMedium, groupEventsByPlace, hasEndHour, placeNameOf, timeModeText } from "../data/bibaCal.js";
import { venueStreetLine, venuePostalCityLine } from "../utils.js";

const PIN_COLOR = COLORS.amber;
const PRIVATE_PIN_COLOR = COLORS.pinkFluo;
const CARD_GAP_PX = 12;
const CARD_BOTTOM_PX = 22;
const PIN_SAFE_TOP_PX = 24;
const PIN_SAFE_SIDE_PX = 24;
const PIN_SAFE_RIGHT_PX = 80;
const FIT_RIGHT_PX = 72;

// Le zoom de départ quand aucune épingle n'est à montrer (on se cale alors sur le rayon choisi).
const zoomForRadius = (km) => (km <= 10 ? 12 : km <= 25 ? 11 : km <= 50 ? 10 : 9);

// Repère en SVG inline (même goutte que BibaMap) ; le chiffre, quand le lieu a plusieurs événements, est remis droit (la goutte est tournée de 45°).
const pinIcons = new Map();
// `kind` : "public" (verte), "private" (rose) ou "mixed" (mi-verte, mi-rose : le lieu a des événements publics et privés).
const pinIcon = (count, selected, kind = "public") => {
  const key = `${count}:${selected ? 1 : 0}:${kind}`;
  if (!pinIcons.has(key)) {
    const border = selected ? COLORS.ink : COLORS.paper;
    const background = kind === "private" ? PRIVATE_PIN_COLOR : kind === "mixed" ? `linear-gradient(135deg, ${PIN_COLOR} 50%, ${PRIVATE_PIN_COLOR} 50%)` : PIN_COLOR;
    const numberColor = kind === "private" ? "#fff" : COLORS.paper;
    const label = count > 1 ? `<span style="display:block;transform:rotate(45deg);font:800 ${count > 9 ? 9 : 11}px 'Work Sans',sans-serif;color:${numberColor};line-height:22px;text-align:center;width:22px;">${count}</span>` : "";
    pinIcons.set(
      key,
      L.divIcon({
        className: "",
        html: `<div style="width:26px;height:26px;border-radius:50% 50% 50% 0;background:${background};transform:rotate(-45deg);border:2px solid ${border};box-shadow:0 2px 6px rgba(0,0,0,0.4);display:flex;align-items:center;justify-content:center;">${label}</div>`,
        iconSize: [26, 26],
        iconAnchor: [13, 26],
      })
    );
  }
  return pinIcons.get(key);
};

// Le genre d'une épingle selon les événements du lieu.
const groupKind = (events) => {
  const privateCount = events.filter((e) => e.isPrivate).length;
  return privateCount === 0 ? "public" : privateCount === events.length ? "private" : "mixed";
};

const floatingButtonStyle = {
  width: "44px",
  height: "44px",
  borderRadius: "50%",
  background: COLORS.surfaceAlt,
  border: `2px solid ${COLORS.paperAlt}`,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  cursor: "pointer",
  boxShadow: "0 2px 8px rgba(0,0,0,0.35)",
  padding: 0,
};

// Les puces de période, en haut de la carte (même forme que la légende de BibAtlas ; la puce choisie est verte, comme la bascule Liste / Carte).
// Trois puces, sur une seule ligne dès 360 px ; pas de puce « Tout » (décidé par Mehdi le 2026-12-24) : aucune puce choisie = tout voir, et retoucher la puce choisie l'efface.
function PeriodChips({ chipsRef, period, onChange }) {
  return (
    <div ref={chipsRef} role="group" aria-label="Période" data-cal-period-chips style={{ position: "absolute", left: 10, right: 10, top: 10, zIndex: 1000, display: "flex", flexWrap: "wrap", gap: "4px", pointerEvents: "none" }}>
      {CAL_PERIODS.filter((p) => p.key !== "all").map((p) => {
        const on = period === p.key;
        return (
          <button
            key={p.key}
            type="button"
            data-cal-period={p.key}
            aria-pressed={on}
            onClick={() => onChange(on ? "all" : p.key)}
            style={{
              pointerEvents: "auto",
              padding: "6px 8px",
              borderRadius: "999px",
              border: `1.5px solid ${on ? COLORS.amber : COLORS.paperAlt}`,
              background: on ? COLORS.amber : COLORS.surface,
              color: on ? COLORS.paper : COLORS.inkSoft,
              fontSize: "11px",
              fontWeight: 700,
              cursor: "pointer",
              boxShadow: "0 2px 8px rgba(0,0,0,0.35)",
              fontFamily: "inherit",
            }}
          >
            {p.label}
          </button>
        );
      })}
    </div>
  );
}

// Un toucher sur la carte elle-même (pas sur une épingle) referme le cadre.
function MapClickCloser({ onClick }) {
  useMapEvents({ click: onClick });
  return null;
}

// Le cadrage : sur les épingles et le point de départ ; sans épingle, sur le point de départ au zoom du rayon.
// `topPx` : le bas des puces de période (les épingles, hautes de 26 px, restent en dessous) ; à droite, la colonne des boutons reste dégagée.
// Sans animation : un cadrage animé laisse un minuteur de Leaflet qui part après la fermeture de la carte (bascule vers la Liste tout de suite après l'arrivée).
function fitMap(map, points, origin, radiusKm, topPx) {
  if (!map) return;
  if (points.length === 0) {
    map.setView([origin.lat, origin.lng], zoomForRadius(radiusKm), { animate: false });
    return;
  }
  const all = [...points, [origin.lat, origin.lng]];
  map.fitBounds(L.latLngBounds(all), { paddingTopLeft: [44, Math.max(44, topPx + 34)], paddingBottomRight: [FIT_RIGHT_PX, 44], maxZoom: 14, animate: false });
}

// Cadre la carte au départ. Refait quand les épingles, le point de départ, le rayon ou la période changent.
function FitView({ points, origin, radiusKm, signature, topPx }) {
  const map = useMap();
  useEffect(() => {
    fitMap(map, points, origin, radiusKm, topPx());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);
  return null;
}

// Ce que la liste écrit comme heure : « 21:00 », « En cours », ou « À partir de 21:00 » / « Toute la journée » sans heure de fin.
const eventTimeText = (event, now) => (!hasEndHour(event) ? timeModeText(event) : event.startsAt <= now ? "En cours" : formatTime(event.startsAt));

function PlaceCard({ cardRef, group, now, onOpenEvent }) {
  const venue = group.venue || {};
  const address = [venueStreetLine(venue), venuePostalCityLine(venue)].filter(Boolean).join(" - ");
  return (
    <div
      ref={cardRef}
      data-testid="cal-map-card"
      style={{
        pointerEvents: "auto",
        width: "100%",
        boxSizing: "border-box",
        background: COLORS.surface,
        border: `2px solid ${COLORS.paperAlt}`,
        borderRadius: "14px",
        padding: "12px 14px 4px",
        boxShadow: "0 -2px 14px rgba(0,0,0,0.35)",
        color: COLORS.chalkWhite,
        maxHeight: "230px",
        overflowY: "auto",
      }}
    >
      <div style={{ fontSize: "14.5px", fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{group.name}</div>
      {address && <div style={{ fontSize: "11.5px", color: COLORS.inkSoft, marginTop: "1px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{address}</div>}
      <div style={{ marginTop: "6px" }}>
        {group.events.map((event, i) => (
          <button
            key={event.id}
            type="button"
            data-cal-map-event={event.id}
            onClick={() => onOpenEvent(event)}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "10px",
              width: "100%",
              background: "none",
              border: "none",
              borderTop: `1px solid ${COLORS.paperAlt}`,
              padding: "8px 0",
              textAlign: "left",
              cursor: "pointer",
              color: "inherit",
              font: "inherit",
            }}
          >
            <span style={{ flex: 1, minWidth: 0 }}>
              <span style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "13.5px", fontWeight: 700, minWidth: 0 }}>
                {event.isPrivate && <span data-cal-map-event-lock style={{ display: "flex", flexShrink: 0 }}><NavIcon name="lock" size={12} color={COLORS.inkSoft} /></span>}
                <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{event.title}</span>
              </span>
              <span style={{ display: "block", fontSize: "12px", color: COLORS.inkSoft, marginTop: "1px" }}>
                <span style={{ color: COLORS.amber, fontWeight: 700 }}>{formatDayMedium(event.startsAt)}</span>
                {` · ${eventTimeText(event, now)}`}
                {placeNameOf(event) !== group.name && ` · ${placeNameOf(event)}`}
              </span>
            </span>
            <NavIcon name="chevron-right" size={14} color={COLORS.inkSoft} />
          </button>
        ))}
      </div>
    </div>
  );
}

// `events` : les événements à poser sur la carte (ceux de la liste, déjà filtrés par la catégorie et la période) ; `origin` : { lat, lng } ;
// `period` / `onPeriodChange(key)` : la période choisie ; `onOpenEvent(event)` : ouvre la fiche (même fiche que depuis la liste).
export function BibaCalMap({ events, origin, radiusKm, now, period = "all", onPeriodChange = () => {}, onOpenEvent }) {
  const groups = useMemo(() => groupEventsByPlace(events), [events]);
  const [selectedKey, setSelectedKey] = useState(null);
  const mapRef = useRef(null);
  const cardRef = useRef(null);
  const chipsRef = useRef(null);
  const chipsBottom = () => (chipsRef.current ? chipsRef.current.offsetTop + chipsRef.current.offsetHeight : 0);
  const selected = groups.find((g) => g.key === selectedKey) || null;

  const points = useMemo(() => groups.map((g) => [g.lat, g.lng]), [groups]);
  const signature = `${origin.lat},${origin.lng}|${radiusKm}|${period}|${groups.map((g) => g.key).join(",")}`;

  // Un filtre qui retire le lieu choisi referme son cadre.
  useEffect(() => {
    if (selectedKey && !selected) setSelectedKey(null);
  }, [selectedKey, selected]);

  // Décale la carte pour que l'épingle choisie reste visible au-dessous des puces et au-dessus du cadre (refait si le cadre change de hauteur, et après le recentrage).
  const keepPinVisible = () => {
    const map = mapRef.current;
    const el = cardRef.current;
    if (!map || !el || !selected) return;
    map.panInside([selected.lat, selected.lng], {
      paddingTopLeft: [PIN_SAFE_SIDE_PX, Math.max(PIN_SAFE_TOP_PX, chipsBottom()) + 26],
      paddingBottomRight: [PIN_SAFE_RIGHT_PX, el.offsetHeight + CARD_BOTTOM_PX + CARD_GAP_PX],
    });
  };
  useEffect(() => {
    const el = cardRef.current;
    if (!mapRef.current || !el || !selected) return undefined;
    keepPinVisible();
    if (typeof ResizeObserver === "undefined") return undefined;
    let firstReport = true;
    const observer = new ResizeObserver(() => {
      if (firstReport) {
        firstReport = false;
        return;
      }
      keepPinVisible();
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [selectedKey]);

  // La croix : retour au cadrage d'ouverture (le point de départ et tous les repères de la période) ; un cadre ouvert reste, son épingle reste visible.
  const recenter = () => {
    fitMap(mapRef.current, points, origin, radiusKm, chipsBottom());
    keepPinVisible();
  };

  const emptyMessage = groups.length === 0 ? (CAL_PERIODS.find((p) => p.key === period) || {}).none || "" : "";

  return (
    <div data-cal-map style={{ position: "relative", height: "clamp(380px, 62vh, 640px)", borderRadius: "16px", overflow: "hidden", border: `2px solid ${COLORS.paperAlt}`, marginBottom: "12px" }}>
      <MapContainer ref={mapRef} center={[origin.lat, origin.lng]} zoom={zoomForRadius(radiusKm)} zoomControl={false} style={{ width: "100%", height: "100%" }}>
        <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
        <FitView points={points} origin={origin} radiusKm={radiusKm} signature={signature} topPx={chipsBottom} />
        <MapClickCloser onClick={() => setSelectedKey(null)} />
        <CircleMarker center={[origin.lat, origin.lng]} radius={7} interactive={false} pathOptions={{ color: COLORS.paper, weight: 3, fillColor: COLORS.jetonFluo, fillOpacity: 1 }} />
        {groups.map((g) => (
          <Marker
            key={g.key}
            position={[g.lat, g.lng]}
            icon={pinIcon(g.events.length, g.key === selectedKey, groupKind(g.events))}
            eventHandlers={{ click: () => setSelectedKey(g.key) }}
          />
        ))}
      </MapContainer>
      <PeriodChips chipsRef={chipsRef} period={period} onChange={onPeriodChange} />
      {emptyMessage && (
        <div style={{ position: "absolute", left: 0, right: 0, top: "46%", display: "flex", justifyContent: "center", zIndex: 1000, pointerEvents: "none", padding: "0 24px" }}>
          <p data-cal-map-empty style={{ margin: 0, padding: "10px 14px", borderRadius: "12px", background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, color: COLORS.inkSoft, fontSize: "13px", fontStyle: "italic", textAlign: "center" }}>
            {emptyMessage}
          </p>
        </div>
      )}
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, display: "flex", flexDirection: "column", zIndex: 1000, pointerEvents: "none" }}>
        <div
          style={{ alignSelf: "flex-end", display: "flex", flexDirection: "column", alignItems: "center", gap: "10px", margin: `0 16px ${selected ? CARD_GAP_PX : 16}px 0`, pointerEvents: "auto" }}
        >
          <button onClick={() => mapRef.current?.zoomIn()} title="Zoomer" aria-label="Zoomer" style={floatingButtonStyle}>
            <NavIcon name="plus" size={20} color={COLORS.amber} />
          </button>
          <button onClick={() => mapRef.current?.zoomOut()} title="Dézoomer" aria-label="Dézoomer" style={floatingButtonStyle}>
            <NavIcon name="minus" size={20} color={COLORS.amber} />
          </button>
          <button onClick={recenter} data-cal-recenter title="Recentrer la carte" aria-label="Recentrer la carte" style={{ ...floatingButtonStyle, width: "52px", height: "52px" }}>
            <NavIcon name="crosshair" size={24} color={COLORS.amber} />
          </button>
        </div>
        {selected && (
          <div style={{ margin: `0 ${CARD_GAP_PX}px ${CARD_BOTTOM_PX}px` }}>
            <PlaceCard cardRef={cardRef} group={selected} now={now} onOpenEvent={onOpenEvent} />
          </div>
        )}
      </div>
    </div>
  );
}
