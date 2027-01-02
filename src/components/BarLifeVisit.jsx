// BarLife : visiter la ville d'un de mes Bibax, en lecture seule (Mehdi, 2027-01-01). La liste, sa ville, puis l'intérieur de ses bars. Données : src/data/barLifeVisit.js.
import { useEffect, useState } from "react";
import { COLORS } from "../constants.js";
import { EntityAvatar, PrimaryButton } from "./ui.jsx";
import { NavIcon } from "./icons.jsx";
import { Help } from "./BarLifeRules.jsx";
import { PillTabs } from "./PillTabs.jsx";
import { BarRoomScene } from "./BarLifeScenes.jsx";
import { KitchenScene, TerraceScene } from "./BarLifeFizzRooms.jsx";
import { GamesRoomScene } from "./BarLifeGamesRoom.jsx";
import { CityScene, Dots, FIT_TEXT, SKILL, ThemeScene } from "./BarLifeCity.jsx";
import { CITY_MAX_LEVEL, CITY_OBJECT, DISTRICT, PLACES, THEME, cityLevel, fitOf, hiredIn, placed, roleName } from "../barCity.js";
import { companyName, FIZZ_ROOMS, MAX_LEVEL, OBJECT, OBJECTS, ROOM_STAFF, STAFF, barLevel, hasRoom, levelOf, tenantOf } from "../barLife.js";
import { stylesText } from "./BarLifeBeer.jsx";
import { notify } from "./MessageToast.jsx";
import { leaveTip, loadNeighbors, loadVisit } from "../data/barLifeVisit.js";

const small = { fontSize: "13px", color: COLORS.inkSoft };
const note = (text) => <p style={{ ...small, textAlign: "center", margin: "24px 0" }}>{text}</p>;
const since = (ms) => new Date(ms).toLocaleDateString("fr-BE", { day: "numeric", month: "long", year: "numeric" });
const Close = ({ label, onClick }) => (
  <button type="button" aria-label={label} title={label} onClick={onClick} style={{ background: "none", border: "none", padding: "8px", margin: "-8px", cursor: "pointer", display: "flex", flexShrink: 0 }}>
    <NavIcon name="x" size={20} color={COLORS.inkSoft} />
  </button>
);
const Title = ({ title, text, left, children }) => (
  <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
    {left}
    <div style={{ flex: 1, minWidth: 0 }}>
      <div data-visit-title style={{ fontWeight: 700, fontSize: "16px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{title}</div>
      <div style={{ ...small, marginTop: "2px" }}>{text}</div>
    </div>
    {children}
  </div>
);
const HINT = "Touche un objet pour voir son niveau";
const groupOf = (n) => companyName(n, n.name);

// Ce qu'on a touché : son nom et son niveau.
function Info({ name, level, max, text, hint }) {
  return (
    <div style={{ minHeight: "60px", paddingTop: "14px" }}>
      {name ? (
        <div data-visit-info style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px" }}>
          <div>
            <div style={{ fontWeight: 700, fontSize: "16px" }}>{name}</div>
            {text && <div style={{ ...small, marginTop: "2px" }}>{text}</div>}
          </div>
          {level > 0 && <Dots n={level} max={max} label={`Niveau ${level} sur ${max}`} />}
        </div>
      ) : <div style={{ ...small, textAlign: "center" }}>{hint}</div>}
    </div>
  );
}
function ClassicVisit({ bar, group }) {
  const { beer } = bar.city;
  const now = Date.now();
  const [room, setRoom] = useState("bar");
  const [selected, setSelected] = useState(null);
  const pick = (id) => setSelected(selected === id ? null : id);
  const rooms = [{ key: "bar", label: "Bar" }, ...(bar.games ? [{ key: "games", label: "Jeux" }] : []), ...Object.keys(FIZZ_ROOMS).filter((k) => hasRoom(bar, k)).map((k) => ({ key: k, label: FIZZ_ROOMS[k].name }))];
  const nameOf = (id) => (id === "beer" ? beer.name : OBJECT[id] ? OBJECT[id].name : id.startsWith("crew_") ? ROOM_STAFF[id.slice(5)].role : (STAFF[Number(id.slice(5))] || STAFF[0]).role);
  // sans caisse : les dessins savent que c'est une visite, pas de flèche et chaque objet se touche
  const props = { bar: { ...bar, cash: undefined }, selected, onSelect: pick, names: nameOf, available: () => false, hiring: false };
  return (
    <>
      {rooms.length > 1 && <PillTabs tabs={rooms} active={room} onChange={(r) => { setRoom(r); setSelected(null); }} marginBottom="0" />}
      <div style={{ margin: "0 -20px" }}>{room === "terrace" ? <TerraceScene {...props} /> : room === "kitchen" ? <KitchenScene {...props} /> : room === "games" ? <GamesRoomScene {...props} /> : <BarRoomScene {...props} now={now} party={null} />}</div>
      <Info name={selected && nameOf(selected)} level={selected && OBJECT[selected] ? levelOf(bar, selected) : 0} max={MAX_LEVEL} text={selected === "beer" && `La bière de ${group}, ${stylesText(beer, now)}`} hint={OBJECTS.some((o) => (o.room || "bar") === room && levelOf(bar, o.id) > 0) ? HINT : "Encore vide"} />
    </>
  );
}
function ThemedVisit({ b, beer = null, group }) {
  const now = Date.now();
  const [slot, setSlot] = useState(null);
  const [team, setTeam] = useState(false);
  const id = slot === null ? null : b.slots[slot];
  const crew = hiredIn(b);
  return (
    <>
      <div style={{ margin: "0 -20px" }}><ThemeScene b={b} beer={beer} now={now} visit slot={slot} team={team} onTeam={() => { setSlot(null); setTeam(!team); }} onSlot={(i) => { setTeam(false); setSlot(slot === i ? null : i); }} /></div>
      {team ? (
        <div data-visit-team style={{ paddingTop: "14px" }}>{crew.length === 0 ? note("Personne n'est encore engagé") : crew.map((r) => <div key={r} style={{ marginBottom: "10px" }}><div style={{ fontWeight: 700, fontSize: "15px" }}>{roleName(b.theme, r)}</div><div style={{ ...small, marginTop: "2px" }}>{SKILL[r]}</div></div>)}</div>
      ) : (
        <Info name={slot === "beer" ? beer.name : id && CITY_OBJECT[id].name} text={slot === "beer" && `La bière de ${group}, ${stylesText(beer, now)}`} level={id ? cityLevel(b, id) : 0} max={CITY_MAX_LEVEL} hint={placed(b).length > 0 ? HINT : "Encore vide"} />
      )}
    </>
  );
}

// Le pourboire : offert par le jeu, il ne coûte rien à celui qui visite.
function TipButton({ who, onTip }) {
  const [busy, setBusy] = useState(false);
  if (!who.tip) return null;
  if (who.tip !== "open") return <div data-visit-tip={who.tip} style={{ ...small, textAlign: "center", marginTop: "12px", color: who.tip === "done" ? COLORS.amber : COLORS.inkSoft, fontWeight: 700 }}>{who.tip === "done" ? "Pourboire laissé aujourd'hui" : "Son pot à pourboires est plein aujourd'hui"}</div>;
  const give = async () => {
    setBusy(true);
    const res = await leaveTip(who.id);
    setBusy(false);
    if (!res) return notify("Le pourboire n'est pas parti.\nRéessaie dans un instant.");
    onTip(res.tip);
    if (res.ok) notify(`${who.name} va recevoir ton pourboire.\nIl est offert par le jeu.`, "info");
  };
  return <div style={{ marginTop: "12px" }}><PrimaryButton disabled={busy} onClick={give} style={{ width: "100%" }}><span data-visit-tip="open">Laisser un pourboire</span></PrimaryButton></div>;
}
function CityVisit({ who, onClose, onTip }) {
  const [data, setData] = useState(undefined); // undefined : chargement ; null : impossible
  const [district, setDistrict] = useState(null);
  const [inside, setInside] = useState(false);
  useEffect(() => {
    let alive = true;
    loadVisit(who.id).then((v) => alive && setData(v));
    return () => {
      alive = false;
    };
  }, [who.id]);
  const face = <EntityAvatar photoUrl={who.avatarUrl} size={38} />;
  if (!data) return <div style={{ paddingTop: "14px" }}><Title left={face} title={groupOf(who)} text={`La ville de ${who.name}`}><Close label="Fermer la visite" onClick={onClose} /></Title>{note(data === null ? "Visite impossible pour le moment" : "Chargement...")}</div>;
  const { bar, lake } = data;
  const classicName = bar.name || `Chez ${who.name}`;
  const t = district === "lake" ? lake && lake.b : district ? tenantOf(bar, district) : null;
  const classic = t === "classic";
  const name = classic ? classicName : district === "lake" ? lake && lake.name : t ? t.name || THEME[t.theme].name : "";
  const kind = classic ? `Bar classique, niveau ${barLevel(bar)}` : t ? `${THEME[t.theme].name}${district === "lake" ? ", à trois" : ""}` : "";
  if (inside && t) {
    return (
      <div style={{ paddingTop: "14px" }}>
        <div style={{ marginBottom: "12px" }}><Title left={face} title={name} text={kind}><Close label="Sortir du bar" onClick={() => setInside(false)} /></Title></div>
        {classic ? <ClassicVisit bar={bar} group={groupOf(who)} /> : <ThemedVisit b={t} beer={district === "lake" ? null : bar.city.beer} group={groupOf(who)} />}
      </div>
    );
  }
  return (
    <div style={{ paddingTop: "14px" }}>
      <div style={{ marginBottom: "12px" }}><Title left={face} title={groupOf(who)} text={`La ville de ${who.name}`}><Close label="Fermer la visite" onClick={onClose} /></Title></div>
      <div style={{ margin: "0 -20px" }}><CityScene bar={bar} barName={classicName} visit lake={lake ? { name: lake.name, sub: "À trois", open: true } : null} selected={district} onSelect={(id) => setDistrict(district === id ? null : id)} /></div>
      <div style={{ minHeight: "122px", paddingTop: "14px" }}>
        {!district ? <><div style={{ ...small, textAlign: "center" }}>Touche un bar pour y entrer</div><TipButton who={who} onTip={onTip} /></> : !t ? (
          <div style={{ ...small, textAlign: "center" }}>{district === "lake" ? "Le thème n'est pas encore choisi" : `Pas encore de bar, ${DISTRICT[district].name}`}</div>
        ) : (
          <>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", marginBottom: "12px" }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 700, fontSize: "16px" }}>{name}</div>
                <div style={{ ...small, marginTop: "2px" }}>{kind}</div>
                <div style={{ ...small, marginTop: "2px" }}>Ouvert le {since(classic ? bar.born : t.opened)}</div>
              </div>
              {!classic && (
                <div style={{ flexShrink: 0, textAlign: "right", ...small, fontSize: "12.5px" }}>
                  <span style={{ display: "flex", justifyContent: "flex-end", marginBottom: "4px" }}><Dots n={fitOf(t.theme, district)} max={3} label={FIT_TEXT[fitOf(t.theme, district)]} /></span>
                  {placed(t).length} objet{placed(t).length > 1 ? "s" : ""} sur {PLACES}
                </div>
              )}
            </div>
            <PrimaryButton onClick={() => setInside(true)} style={{ width: "100%" }}><span data-visit-enter>Entrer</span></PrimaryButton>
          </>
        )}
      </div>
    </div>
  );
}

// La liste de mes Bibax qui jouent.
export function BarVisits() {
  const [list, setList] = useState(undefined);
  const [whoId, setWho] = useState(null);
  const who = whoId && (list || []).find((n) => n.id === whoId);
  useEffect(() => {
    let alive = true;
    loadNeighbors().then((l) => alive && setList(l));
    return () => {
      alive = false;
    };
  }, []);
  if (who) return <CityVisit who={who} onClose={() => setWho(null)} onTip={(tip) => setList((l) => l.map((n) => (n.id === who.id ? { ...n, tip } : n)))} />;
  if (list === undefined) return note("Chargement...");
  if (list === null) return note("Visites impossibles pour le moment");
  if (list.length === 0) return note("Aucun de tes Bibax n'a encore ouvert de bar");
  return (
    <div style={{ paddingTop: "14px" }}>
      <div style={{ fontWeight: 700, fontSize: "16px", marginBottom: "10px", display: "flex", alignItems: "center", gap: "8px" }}>Tes Bibax<Help about="Les visites" /></div>
      {list.map((n) => (
        <button key={n.id} type="button" data-visit={n.id} onClick={() => setWho(n.id)} style={{ width: "100%", boxSizing: "border-box", display: "flex", alignItems: "center", gap: "12px", background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "12px", padding: "10px 14px", marginBottom: "8px", color: COLORS.ink, cursor: "pointer", textAlign: "left", fontFamily: "'Work Sans', sans-serif" }}>
          <EntityAvatar photoUrl={n.avatarUrl} size={38} />
          <span style={{ flex: 1, minWidth: 0 }}>
            <span style={{ display: "block", fontWeight: 700, fontSize: "15px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{n.name}</span>
            <span style={{ display: "block", ...small, marginTop: "2px" }}>{groupOf(n)}</span>
          </span>
          <span style={{ ...small, flexShrink: 0 }}>{n.bars} bar{n.bars > 1 ? "s" : ""}</span>
        </button>
      ))}
    </div>
  );
}
