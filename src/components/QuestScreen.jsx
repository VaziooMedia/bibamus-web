// GlowMap, le jeu de la carte (BibaPlay, clé `quest`). Écran : la carte des communes de Belgique, qui s'allument avec mes contributions ; une commune de près ; le moment où un palier est atteint.
import React, { useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { COLORS } from "../constants.js";
import { usePlayGames } from "../data/playGames.js";
import { useListReturn } from "../hooks/useListReturn.js";
import { MAP_CREDIT, MASTERED, homeOf, ideasFor, KNOWN, levelOf, loadMyQuest, loadQuestZone, loadShapes, shapesNow } from "../data/quest.js";
import { NavIcon } from "./icons.jsx";
import { FizzToken } from "./WalletScreen.jsx";
import { PageFooterNav, PageHeader, PrimaryButton } from "./ui.jsx";

const GREEN = COLORS.amber;
const LIGHT = "#F2F2E8";
const FILL = ["#101D2D", "#1B5136", "#27A14E", GREEN];
const TEXT = ["#8792A6", LIGHT, "#FFFFFF", "#08131F"];
const LEVELS = ["Éteinte", "Allumée", "Connue", "Maîtrisée"];
const small = { fontSize: "13px", color: COLORS.inkSoft, lineHeight: 1.4 };
const number = { fontFamily: "'Urbanist', sans-serif", fontWeight: 900 };
const line = { display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", width: "100%", boxSizing: "border-box", padding: "10px 0", background: "none", border: "none", borderBottom: `1px solid ${COLORS.paperAlt}`, color: COLORS.ink, fontFamily: "'Work Sans', sans-serif", fontSize: "15px", textAlign: "left" };
const plural = (n, word) => `${n} ${word}${n > 1 ? "s" : ""}`;

export function QuestIcon({ size = 24, color = GREEN }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.1" strokeLinejoin="round" aria-hidden="true" style={{ display: "block", flexShrink: 0 }}>
      <path d="M9 4L3 6.5v14L9 18l6 2.5 6-2.5v-14L15 6.5z" />
      <path d="M9 4v14M15 6.5v14" />
    </svg>
  );
}
// Le nom du jeu : « Glow » en clair, « Map » en vert fluo (choix de Mehdi, 2027-01-02, 11:57). Un nom réglé dans la Gestion s'affiche tel quel.
export const QuestName = () => <>Glow<span style={{ color: GREEN }}>Map</span></>;
const Fizz = ({ n, size = 17 }) => <span style={{ ...number, display: "inline-flex", alignItems: "center", gap: "5px", fontSize: `${size}px`, color: GREEN, flexShrink: 0 }}><FizzToken size={size} />{n}</span>;
const Title = ({ children, side }) => (
  <div style={{ display: "flex", alignItems: "center", gap: "9px", margin: "20px 0 6px" }}>
    <svg width="9" height="12" aria-hidden="true"><path d="M0 0l9 6-9 6z" fill={GREEN} /></svg>
    <span style={{ fontWeight: 700, fontSize: "16px", flex: 1 }}>{children}</span>
    {side && <span style={{ ...small, color: COLORS.ink, fontWeight: 700, fontSize: "15px" }}>{side}</span>}
  </div>
);

// La carte. `focus` : la commune ouverte ; `glow` : celle qui vient de s'allumer. Un toucher sur une commune l'ouvre.
function CommuneMap({ shapes, zones, home, focus, glow, height, onPick }) {
  const box = useRef(null);
  const ref = useRef(null); // { map, layer, names, byId }
  const live = useRef({});
  live.current = { zones, focus, glow, onPick };
  const target = glow || focus;
  const styleOf = (f) => {
    const z = live.current.zones[f.properties.id] || [0, 0, 0];
    const level = levelOf(z[2]);
    const on = f.properties.id === (live.current.glow || live.current.focus);
    return { fillColor: FILL[level], fillOpacity: 1, color: on ? "#FFF1D6" : level ? "#08131F" : "#33495F", weight: on ? 3 : 1.2, dashArray: !on && z[0] === 0 ? "3 4" : null };
  };
  const names = () => {
    const { map, byId, names: group } = ref.current;
    group.clearLayers();
    const zoom = map.getZoom();
    const view = map.getBounds();
    if (zoom < 8.5) return;
    shapes.list.forEach((p) => {
      if (!view.contains([p.y, p.x])) return;
      const z = live.current.zones[p.id] || [0, 0, 0];
      const level = levelOf(z[2]);
      const b = byId[p.id].getBounds();
      const wide = map.latLngToContainerPoint(b.getNorthEast()).x - map.latLngToContainerPoint(b.getSouthWest()).x;
      const big = zoom >= 10.5;
      const size = level ? (big ? 13 : 11.5) : 10.5;
      const on = p.id === (live.current.glow || live.current.focus);
      if (!on && p.name.length * size * 0.56 > wide * (level && !(live.current.glow || live.current.focus) ? 1.05 : 0.7)) return;
      if (on && p.name.length * size * 0.56 > wide) return; // son nom est déjà écrit sous la carte
      const score = level > 0 && z[0] > 0 && (big || on) ? `<br><b style="font:900 13px Urbanist,sans-serif">${z[1]} / ${z[0]}</b>` : "";
      const label = document.createElement("div");
      label.textContent = p.name;
      group.addLayer(L.marker([p.y, p.x], { interactive: false, keyboard: false, icon: L.divIcon({ className: "", iconSize: [0, 0], html: `<div data-quest-name style="position:absolute;transform:translate(-50%,-50%);white-space:nowrap;text-align:center;line-height:1.2;color:${TEXT[level]};font:${level ? 700 : 500} ${size}px 'Work Sans',sans-serif">${label.innerHTML}${score}</div>` }) }));
    });
  };
  useEffect(() => {
    const renderer = L.canvas({ padding: 0.4, tolerance: 2 });
    // Leaflet peut encore demander un dessin alors que la carte vient d'être retirée : sans ce garde, une erreur.
    const draw = renderer._redraw;
    renderer._redraw = function () { if (this._ctx) draw.call(this); };
    const map = L.map(box.current, { zoomControl: false, attributionControl: false, minZoom: 7, maxZoom: 13, zoomSnap: 0.25, maxBounds: [[49.2, 2], [51.8, 6.9]], maxBoundsViscosity: 0.8, renderer });
    const byId = {};
    const layer = L.geoJSON(shapes.geo, { style: styleOf, onEachFeature: (f, l) => { byId[f.properties.id] = l; l.on("click", () => live.current.onPick && live.current.onPick(f.properties.id)); } });
    map.setView(home ? [home.y, home.x] : [50.6, 4.6], home ? 9.75 : 7.5);
    layer.addTo(map);
    ref.current = { map, layer, byId, names: L.layerGroup().addTo(map) };
    map.on("moveend zoomend", names);
    names();
    return () => {
      map.remove();
      ref.current = null;
    };
  }, [shapes]);
  useEffect(() => {
    const { map, layer, byId } = ref.current;
    map.invalidateSize({ pan: false });
    layer.setStyle(styleOf);
    if (target && byId[target]) {
      byId[target].bringToFront();
      map.fitBounds(byId[target].getBounds(), { padding: [30, 22], maxZoom: 11, animate: false });
    }
    names();
  }, [zones, target, height]);
  return <div ref={box} data-quest-map style={{ height, background: COLORS.paper, margin: "0 -20px", position: "relative", zIndex: 0, touchAction: "none" }} />;
}

// Une commune de près : mon palier, quelques lieux à découvrir, puis BibAtlas pour la liste complète (Mehdi, 2027-01-02, 12:09 : dans une grande ville, tout lister serait interminable).
function ZonePage({ zone, mine, amounts, known, onNear, onClose, onOpenVenue, onOpenCity, onAddVenue }) {
  const [near, setNear] = useState(known); // `known` : ce qui était affiché avant d'ouvrir une fiche, remontré aussitôt au retour
  useEffect(() => {
    let alive = true;
    loadQuestZone(zone.id).then((v) => {
      if (!alive) return;
      setNear((old) => v || old || null);
      if (v) onNear({ zone: zone.id, near: v });
    });
    return () => {
      alive = false;
    };
  }, [zone.id]);
  const [total, done, points] = mine;
  const level = levelOf(points);
  const next = level >= 2 ? MASTERED : KNOWN;
  const venues = near ? near.venues : [];
  return (
    <div data-quest-zone={zone.id} style={{ paddingTop: "16px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h2 style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "22px", margin: 0 }}>{zone.name}</h2>
        <button type="button" aria-label="Fermer" onClick={onClose} style={{ background: "none", border: "none", padding: "8px", margin: "-8px", cursor: "pointer", display: "flex" }}><NavIcon name="x" size={20} color={COLORS.inkSoft} /></button>
      </div>
      <div style={{ ...small, display: "flex", justifyContent: "space-between", marginTop: "3px" }}>
        <b data-quest-level={level} style={{ color: level ? GREEN : COLORS.inkSoft }}>{LEVELS[level]}</b>
        {level > 0 && level < 3 && <span>encore {plural(next - points, "point")} avant « {LEVELS[level + 1]} »</span>}
      </div>
      <div style={{ height: "8px", borderRadius: "4px", background: COLORS.paperAlt, marginTop: "7px", overflow: "hidden" }}><div style={{ width: `${Math.min(100, (points / MASTERED) * 100)}%`, height: "100%", background: GREEN }} /></div>
      {total === 0 && <p style={{ ...small, fontSize: "14.5px", color: COLORS.ink, margin: "18px 0 4px", display: "flex", justifyContent: "space-between", alignItems: "center" }}><span>Aucun lieu ici pour le moment.<br />Ajoute le premier !</span><Fizz n={amounts.first} /></p>}
      {near === null && <p style={{ ...small, textAlign: "center", marginTop: "24px" }}>Connexion impossible.<br />Réessaie dans un instant.</p>}
      {total > 0 && <Title side={`${done} sur ${total}`}>Les lieux</Title>}
      {near && total > 0 && venues.length === 0 && <p style={{ ...small, margin: "4px 0 6px" }}>Tu as checké tous les lieux connus ici.</p>}
      {venues.map((v) => (
        <button key={v.id} type="button" data-quest-venue={v.id} onClick={() => onOpenVenue(v.id)} style={{ ...line, cursor: "pointer" }}>
          <span style={{ minWidth: 0 }}>{v.name}{v.village && <span style={{ ...small, display: "block" }}>{v.village}</span>}</span>
          <NavIcon name="chevron-right" size={14} color={COLORS.inkSoft} />
        </button>
      ))}
      {near && near.city && total > venues.length && (
        <button type="button" data-quest-all onClick={() => onOpenCity(near.city)} style={{ ...line, cursor: "pointer", color: GREEN, fontWeight: 700, fontSize: "14.5px", borderBottom: "none" }}>
          <span>{total > 1 ? `Voir les ${total} lieux` : "Voir le lieu"} dans <span style={{ color: COLORS.ink }}>Bib</span>Atlas</span>
          <NavIcon name="chevron-right" size={14} color={GREEN} />
        </button>
      )}
      <button type="button" data-quest-add onClick={onAddVenue} style={{ width: "100%", marginTop: "18px", padding: "12px", borderRadius: "10px", border: `2px solid ${GREEN}`, background: "none", color: GREEN, fontFamily: "'Work Sans', sans-serif", fontWeight: 700, fontSize: "15px", cursor: "pointer" }}>Ajouter un lieu manquant</button>
    </div>
  );
}

const CONFETTI = Array.from({ length: 32 }, (_, i) => ({ left: (i * 37) % 100, delay: (i % 8) * 0.12, size: 5 + (i % 3), turn: (i * 53) % 180, color: [GREEN, COLORS.pinkFluo, "#F2C94C", "#35C8F0"][i % 4] }));
// Un palier atteint, une commune à la fois.
function Won({ zone, gain, onNext }) {
  const row = (label, n) => <div style={line}><span>{label}</span><Fizz n={n} /></div>;
  const title = gain.master !== undefined ? `${zone.name} est maîtrisée !` : `${zone.name} s'allume !`;
  return (
    <div data-quest-won={zone.id} style={{ paddingTop: "18px", textAlign: "center" }}>
      <h2 style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "25px", margin: 0 }}>{title}</h2>
      {gain.first !== undefined && <div style={{ ...small, fontSize: "14.5px", marginTop: "4px" }}>Tu es la première personne à y ajouter un lieu</div>}
      <div style={{ marginTop: "12px" }}>
        {gain.first > 0 && row("Premier lieu de la commune", gain.first)}
        {gain.light > 0 && row("Commune allumée", gain.light)}
        {gain.master > 0 && row("Commune maîtrisée", gain.master)}
        {(gain.light === 0 || gain.master === 0) && <div style={{ ...small, marginTop: "10px" }}>Tu as déjà gagné le maximum de Fizz de la semaine</div>}
      </div>
      <PrimaryButton onClick={onNext} style={{ width: "100%", marginTop: "20px" }}><span data-quest-next>Continuer</span></PrimaryButton>
    </div>
  );
}

function Rules({ amounts, onClose }) {
  const row = (label, value) => <div style={{ ...line, fontSize: "14.5px" }}><span>{label}</span><span style={{ ...number, fontSize: "16px", color: GREEN, flexShrink: 0 }}>{value}</span></div>;
  return (
    <div onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.55)", zIndex: 60, display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
      <div role="dialog" aria-label="Règles" data-quest-rules onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxWidth: "480px", maxHeight: "90dvh", overflowY: "auto", boxSizing: "border-box", background: COLORS.surface, borderRadius: "16px 16px 0 0", padding: "14px 20px calc(20px + env(safe-area-inset-bottom, 0px))" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h2 style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "19px", margin: 0 }}>Règles</h2>
          <button type="button" aria-label="Fermer" onClick={onClose} style={{ background: "none", border: "none", padding: "6px", cursor: "pointer", display: "flex" }}><NavIcon name="x" size={20} color={COLORS.inkSoft} /></button>
        </div>
        <p style={{ fontSize: "14px", lineHeight: 1.5, margin: "8px 0 0" }}>Chaque commune s'allume quand tu y découvres des lieux.<br />Un lieu checké dix fois compte une seule fois.</p>
        <Title>Tes points</Title>
        {row("Checker un lieu", "1")}
        {row("Le noter", "1")}
        {row("Ajouter un lieu manquant, une fois validé", "3")}
        {row("Suggestion acceptée sur un lieu", "3")}
        <Title>Les paliers</Title>
        {row("Allumée", "1 point")}
        {row("Connue", `${KNOWN} points`)}
        {row("Maîtrisée", `${MASTERED} points`)}
        <Title>Les Fizz</Title>
        {row("Allumer une commune", <Fizz n={amounts.light} />)}
        {row("La maîtriser", <Fizz n={amounts.master} />)}
        {row("Y ajouter le tout premier lieu", <Fizz n={amounts.first} />)}
        <p style={{ ...small, margin: "12px 0 0" }}>{amounts.week} Fizz par semaine au maximum, sans compter les premiers lieux.<br />Ce que tu avais fait avant le jeu compte sur ta carte, sans Fizz.<br />Toi seul vois ta carte.</p>
      </div>
    </div>
  );
}

// Les paliers payés par le serveur et pas encore montrés, gardés hors de l'écran : le quitter avant la réponse ne fait pas perdre la fête.
let toShow = [];

// Retour d'une fiche, de BibAtlas ou de l'ajout d'un lieu : même commune, même hauteur (norme de l'app, hooks/useListReturn.js). Une entrée depuis BibaPlay repart de la carte.
export function QuestScreen({ onBack, city, onOpenVenue, onOpenCity, onAddVenue, mainScrollRef }) {
  const gameName = usePlayGames().names.quest; // le nom réglé dans la Gestion, s'il y en a un
  const { restored, save, open } = useListReturn("quest", mainScrollRef);
  const [shapes, setShapes] = useState(shapesNow);
  const [quest, setQuest] = useState(restored ? restored.quest : undefined); // undefined : chargement ; null : impossible
  const [focus, setFocus] = useState(restored ? restored.focus : null);
  const [won, setWon] = useState(toShow); // [[commune, gains], ...] à montrer l'une après l'autre
  const [rules, setRules] = useState(false);
  useEffect(() => save({ focus, quest }), [focus, quest]);
  useEffect(() => {
    let alive = true;
    loadShapes().then((s) => alive && setShapes(s));
    const read = () => document.visibilityState === "visible" && loadMyQuest().then((q) => {
      if (q) toShow = [...toShow, ...Object.entries(q.won || {})];
      if (!alive) return;
      setQuest((old) => q || old || null);
      setWon(toShow);
    });
    read();
    document.addEventListener("visibilitychange", read);
    return () => {
      alive = false;
      document.removeEventListener("visibilitychange", read);
    };
  }, []);
  const zones = quest ? quest.zones : {};
  const byId = useMemo(() => Object.fromEntries(shapes ? shapes.list.map((z) => [z.id, z]) : []), [shapes]);
  const ready = shapes && quest;
  const home = useMemo(() => (ready ? homeOf(shapes.list, zones, city) : null), [shapes, quest, city]);
  const ideas = useMemo(() => (ready ? ideasFor(shapes.list, zones, home) : []), [shapes, quest, home]);
  const lit = Object.values(zones).filter((z) => z[2] > 0).length;
  const party = won.length > 0 && byId[won[0][0]] ? won[0] : null;
  const zone = focus && byId[focus];
  const ideaText = { master: (i) => `Encore ${plural(i.left, "point")} pour la maîtriser`, light: (i) => `${i.left} lieu${i.left > 1 ? "x" : ""} à découvrir`, first: () => "Ajoute le premier lieu" };
  return (
    <div style={{ padding: "8px 20px 28px", display: "flex", flexDirection: "column", flex: 1 }}>
      <style>{`@keyframes questFall { from { transform: translateY(-40px) rotate(0deg); opacity: 1; } to { transform: translateY(330px) rotate(320deg); opacity: 0; } } @media (prefers-reduced-motion: reduce) { [data-quest-confetti] { display: none; } }`}</style>
      <PageHeader onBack={onBack} />
      <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "14px" }}>
        <span style={{ width: "46px", height: "46px", borderRadius: "50%", background: COLORS.surface, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><QuestIcon size={25} /></span>
        <h1 style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "26px", lineHeight: 1.1, margin: 0 }}>{gameName || <QuestName />}</h1>
        {ready && <button type="button" aria-label="Règles" onClick={() => setRules(true)} style={{ background: "none", border: "none", padding: "6px", margin: "0 0 0 -8px", cursor: "pointer", display: "flex" }}><NavIcon name="help-circle" size={18} color={COLORS.inkSoft} /></button>}
        {ready && <div data-quest-lit={lit} style={{ marginLeft: "auto", textAlign: "right" }}><div style={{ ...number, fontSize: "21px", lineHeight: 1.1, color: GREEN }}>{lit}</div><div style={small}>{lit > 1 ? "communes" : "commune"}</div></div>}
      </div>
      {!ready ? (
        <p style={{ ...small, textAlign: "center", marginTop: "40px" }}>{shapes === null || quest === null ? <>Connexion impossible.<br />Réessaie dans un instant.</> : "Chargement..."}</p>
      ) : (
        <>
          <div style={{ position: "relative" }}>
            <CommuneMap shapes={shapes} zones={zones} home={home} focus={focus} glow={party ? party[0] : null} height={party ? 320 : zone ? 230 : 430} onPick={party ? null : setFocus} />
            {party && <div data-quest-confetti key={party[0]} aria-hidden="true" style={{ position: "absolute", inset: "0 -20px", overflow: "hidden", pointerEvents: "none" }}>{CONFETTI.map((c, i) => <span key={i} style={{ position: "absolute", top: 0, left: `${c.left}%`, width: `${c.size}px`, height: `${c.size * 1.7}px`, borderRadius: "2px", background: c.color, rotate: `${c.turn}deg`, animation: `questFall 2.4s ${c.delay}s ease-in both` }} />)}</div>}
          </div>
          {party ? (
            <Won zone={byId[party[0]]} gain={party[1]} onNext={() => { toShow = toShow.slice(1); setWon(toShow); }} />
          ) : zone ? (
            <ZonePage key={zone.id} zone={zone} known={restored && restored.near && restored.near.zone === zone.id ? restored.near.near : undefined} onNear={(near) => save({ near })} mine={zones[zone.id] || [0, 0, 0]} amounts={quest.amounts} onClose={() => setFocus(null)} onOpenVenue={open(onOpenVenue)} onOpenCity={open(onOpenCity)} onAddVenue={open(onAddVenue)} />
          ) : (
            <>
              <div style={{ ...small, fontSize: "12px", display: "flex", justifyContent: "center", flexWrap: "wrap", gap: "4px 9px", paddingTop: "12px" }}>
                {[1, 2, 3].map((l) => <span key={l} style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}><span style={{ width: "12px", height: "12px", borderRadius: "3px", background: FILL[l] }} />{LEVELS[l]}</span>)}
                <span style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}><span style={{ width: "12px", height: "12px", borderRadius: "3px", border: "1.5px dashed #5A708A", boxSizing: "border-box" }} />Aucun lieu</span>
              </div>
              {ideas.length > 0 && <Title>À ta portée</Title>}
              {ideas.map((i) => (
                <button key={i.kind} type="button" data-quest-idea={i.kind} onClick={() => setFocus(i.zone.id)} style={{ ...line, cursor: "pointer" }}>
                  <span><b style={{ fontSize: "14.5px" }}>{i.zone.name}</b><span style={{ ...small, display: "block" }}>{ideaText[i.kind](i)}</span></span>
                  {quest.amounts[i.kind] > 0 && <Fizz n={quest.amounts[i.kind]} />}
                </button>
              ))}
            </>
          )}
          <div data-quest-credit style={{ fontSize: "11px", color: COLORS.inkSoft, textAlign: "center", marginTop: "20px" }}>{MAP_CREDIT}</div>
        </>
      )}
      {rules && <Rules amounts={quest.amounts} onClose={() => setRules(false)} />}
      <PageFooterNav onBack={onBack} />
    </div>
  );
}
