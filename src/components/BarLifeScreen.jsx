// ============================================================
// BarLife (BibaPlay) : l'essai du jeu du bar qui grandit (Mehdi, 2026-12-31). Règles : docs/JEU-DU-BAR.md ; calcul : barLife.js ; dessins : BarLifeScenes.jsx.
// Trois vues (Plan, Bar, Jeux une fois la salle ouverte), la caisse qui se remplit même app fermée, 12 objets à améliorer. Ni Fizz ni serveur : la partie reste sur l'appareil.
// Jeu CACHÉ : il n'apparaît dans BibaPlay que sur un appareil où on a maintenu le doigt 2 secondes sur le titre « BibaPlay » (voir BibaPlayHubScreen.jsx).
// Pour le retirer : supprimer ce fichier, BarLifeScenes.jsx, BarLifeGamesRoom.jsx et barLife.js, puis les lignes « barLife » / « BarLife » de App.jsx, bottomNav.js et BibaPlayHubScreen.jsx.
// ============================================================
import React, { useEffect, useRef, useState } from "react";
import { COLORS } from "../constants.js";
import { PageHeader, PageFooterNav, PrimaryButton, SectionTitle } from "./ui.jsx";
import { PillTabs } from "./PillTabs.jsx";
import { BarPlanScene, BarRoomScene } from "./BarLifeScenes.jsx";
import { GamesRoomScene } from "./BarLifeGamesRoom.jsx";
import { loadMyBarEvents } from "../data/barLifeEvents.js";
import { NavIcon } from "./icons.jsx";
import { CAP_HOURS, CROWD_BONUS, GAMES_ROOM, HOURS_PER_STAFF, MAX_LEVEL, NAME_MAX, OBJECT, OBJECTS, STAFF, STAFF_BONUS, barLevel, buy, canBuy, capHours, cleanName, collect, collectEvent, currentEvent, eventBonus, eventFactor, eventFull, eventMax, eventToCollect, gamesReady, hire, isAvailable, isComplete, isFull, levelOf, newBar, nextHire, objectFactor, openGames, pendingAt, priceOf, ratePerHour, readBar, renameBar, renameStaff, staffFactor, staffSales } from "../barLife.js";

const NAVY = "#0D1B2A";
const YELLOW = COLORS.bobYellow;
const BAR_KEY = "bibamus.barlife.v1";
const SHOWN_KEY = "bibamus.barlife.shown";
const fmt = (n) => Math.floor(n).toLocaleString("fr-BE");

const safe = (fn, fallback) => {
  try {
    return fn();
  } catch {
    return fallback; // stockage indisponible : sans importance
  }
};
export const isBarLifeShown = () => safe(() => localStorage.getItem(SHOWN_KEY) === "1", false);
export const setBarLifeShown = (on) => safe(() => (on ? localStorage.setItem(SHOWN_KEY, "1") : localStorage.removeItem(SHOWN_KEY)));
const load = () => safe(() => readBar(JSON.parse(localStorage.getItem(BAR_KEY)), Date.now()), null);
const save = (bar) => safe(() => localStorage.setItem(BAR_KEY, JSON.stringify(bar)));

export function BarLifeName() {
  return (
    <>
      Bar<span style={{ color: COLORS.amber }}>Life</span>
    </>
  );
}
export function BarLifeDisc({ size = 24 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" aria-hidden="true" style={{ flexShrink: 0, display: "block" }}>
      <circle cx="14" cy="14" r="13" fill={NAVY} stroke={COLORS.amber} strokeWidth="1.600" />
      <path d="M7 12h14v9H7zM6 12l2-4h12l2 4M12 21v-5h4v5" fill="none" stroke={COLORS.amber} strokeWidth="1.600" strokeLinejoin="round" />
    </svg>
  );
}

// Donner un nom (au bar, ou à quelqu'un du personnel). En haut de l'écran, pour que le clavier ne le cache pas.
function NameSheet({ title, value, onSave, onClose }) {
  const [text, setText] = useState(value);
  const ok = cleanName(text).length > 0;
  return (
    <div onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", zIndex: 60, display: "flex", alignItems: "flex-start", justifyContent: "center", padding: "calc(16dvh + env(safe-area-inset-top, 0px)) 20px 0" }}>
      <form role="dialog" aria-label={title} data-bar-name onClick={(e) => e.stopPropagation()} onSubmit={(e) => { e.preventDefault(); if (ok) onSave(cleanName(text)); }} style={{ width: "100%", maxWidth: "320px", boxSizing: "border-box", background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "16px", padding: "14px 18px 18px" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "10px" }}>
          <h2 style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "18px", margin: 0 }}>{title}</h2>
          <button type="button" aria-label="Fermer" onClick={onClose} style={{ background: "none", border: "none", padding: "6px", marginRight: "-6px", cursor: "pointer", display: "flex" }}>
            <NavIcon name="x" size={20} color={COLORS.inkSoft} />
          </button>
        </div>
        <input aria-label={title} autoFocus value={text} maxLength={NAME_MAX} autoComplete="off" onChange={(e) => setText(e.target.value)} style={{ width: "100%", boxSizing: "border-box", padding: "12px", fontSize: "16px", fontFamily: "'Work Sans', sans-serif", fontWeight: 600, color: COLORS.ink, background: NAVY, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "10px", outline: "none", marginBottom: "12px" }} />
        <PrimaryButton disabled={!ok} style={{ width: "100%" }}>Valider</PrimaryButton>
      </form>
    </div>
  );
}

function RulesSheet({ onClose }) {
  const text = { fontSize: "13.5px", lineHeight: 1.5, color: COLORS.ink, margin: "0 0 20px" };
  const maxHours = CAP_HOURS + HOURS_PER_STAFF * (STAFF.length - 1);
  return (
    <div onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.55)", zIndex: 60, display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
      <div role="dialog" aria-label="Comment jouer" data-bar-rules onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxWidth: "480px", maxHeight: "90dvh", display: "flex", flexDirection: "column", boxSizing: "border-box", background: COLORS.surface, borderRadius: "16px 16px 0 0" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 20px 8px", flexShrink: 0 }}>
          <h2 style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "19px", margin: 0 }}>Comment jouer</h2>
          <button type="button" aria-label="Fermer les règles" onClick={onClose} style={{ background: "none", border: "none", padding: "6px", cursor: "pointer", display: "flex" }}>
            <NavIcon name="x" size={20} color={COLORS.inkSoft} />
          </button>
        </div>
        <div style={{ overflowY: "auto", overscrollBehavior: "contain", padding: "4px 20px calc(14px + env(safe-area-inset-bottom, 0px))" }}>
          <SectionTitle>Le but</SectionTitle>
          <p style={text}>
            Fais grandir ton bar, jour après jour.
            <br />
            On ne peut pas perdre.
          </p>
          <SectionTitle>La caisse</SectionTitle>
          <p style={text}>
            Ton bar gagne de l'argent tout seul, même quand l'app est fermée.
            <br />
            Reviens toucher « Encaisser » pour le récupérer.
            <br />
            Après {CAP_HOURS} heures, la caisse est pleine et n'augmente plus.
          </p>
          <SectionTitle>Les objets</SectionTitle>
          <p style={text}>
            Touche un « + » pour installer un nouvel objet.
            <br />
            Touche un objet pour l'améliorer, jusqu'au niveau {MAX_LEVEL}.
            <br />
            Chaque niveau rapporte plus par heure.
            <br />
            Il y a {OBJECTS.filter((o) => !o.room).length} objets dans le Bar : le suivant apparaît quand le précédent est installé.
          </p>
          <SectionTitle>Les jeux</SectionTitle>
          <p style={text}>
            Les clients paient pour jouer, et les jeux amènent du monde.
            <br />
            Chaque jeu installé fait vendre {Math.round(CROWD_BONUS * 100)} % de plus au bar, fléchettes comprises.
            <br />
            Au niveau {GAMES_ROOM.level}, tu peux ouvrir la Salle de jeux depuis le Plan pour {fmt(GAMES_ROOM.price)}.
            <br />
            Tu y installes un kicker, un flipper, un billard et une borne d'arcade.
          </p>
          <SectionTitle>Le personnel</SectionTitle>
          <p style={text}>
            Tu commences avec un barman.
            <br />
            Tu peux engager une barmaid au niveau {STAFF[1].level}, puis un serveur au niveau {STAFF[2].level}.
            <br />
            Chaque personne engagée fait vendre {STAFF_BONUS * 100} % de plus et fait tourner la caisse {HOURS_PER_STAFF} heures de plus, jusqu'à {maxHours} heures.
            <br />
            Tout le monde a un salaire par heure, déjà retiré du montant affiché en haut.
            <br />
            Quelqu'un que tu engages rapporte toujours plus qu'il ne coûte.
            <br />
            Quand la caisse est pleine, les salaires s'arrêtent aussi.
            <br />
            Touche quelqu'un pour lui donner un prénom.
          </p>
          <SectionTitle>Les événements</SectionTitle>
          <p style={text}>
            Réponds « On Fire ! » à un événement de BibaCal et ton bar se remplit pendant l'événement.
            <br />
            Les ventes montent jusqu'à × 2 pour un événement privé et × 3 pour un public.
            <br />
            « On Fire ! » donne la moitié du bonus.
            <br />
            Checke le lieu pendant l'événement pour avoir le reste.
            <br />
            Le gain s'encaisse à la fin, même si ta caisse est pleine.
            <br />
            Un événement compte pour 8 heures au maximum, et un seul par jour.
            <br />
            Un événement privé compte à partir de 3 personnes « On Fire ! ».
          </p>
          <SectionTitle>Le niveau du bar</SectionTitle>
          <p style={text}>Il monte toutes les 3 améliorations.</p>
        </div>
      </div>
    </div>
  );
}

export function BarLifeScreen({ onBack, firstName }) {
  const [bar, setBar] = useState(() => load() || newBar(Date.now()));
  const [now, setNow] = useState(() => Date.now());
  const [view, setView] = useState("bar");
  const [selected, setSelected] = useState(null);
  const [gain, setGain] = useState(null); // { n, key } : le montant qui vient d'être encaissé
  const gainTimer = useRef(null);
  const [rules, setRules] = useState(false);
  const [naming, setNaming] = useState(() => (bar.name ? null : "bar")); // "bar", ou le numéro de la personne à nommer ; un bar sans nom le demande à l'ouverture

  useEffect(() => save(bar), [bar]);
  // La caisse avance chaque seconde à l'écran ; au retour dans l'app, elle rattrape le temps passé.
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const t = setInterval(tick, 1000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(t);
      clearTimeout(gainTimer.current);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);

  // Mes événements BibaCal : lus à l'ouverture et au retour dans l'app.
  const [events, setEvents] = useState([]);
  useEffect(() => {
    let alive = true;
    const read = () => document.visibilityState === "visible" && loadMyBarEvents().then((list) => alive && setEvents(list));
    read();
    document.addEventListener("visibilitychange", read);
    return () => {
      alive = false;
      document.removeEventListener("visibilitychange", read);
    };
  }, []);
  const party = currentEvent(bar, events, now);
  const past = eventToCollect(bar, events, now);
  const showGain = (n, key) => {
    setGain({ n, key });
    clearTimeout(gainTimer.current);
    gainTimer.current = setTimeout(() => setGain(null), 1100);
  };
  const doCollectEvent = () => {
    const next = collectEvent(bar, past);
    showGain(next.cash - bar.cash, Date.now());
    setBar(next);
  };

  const pending = pendingAt(bar, now);
  const full = isFull(bar, now);
  const doCollect = () => {
    const t = Date.now();
    const next = collect(bar, t);
    if (next === bar) return;
    showGain(next.cash - bar.cash, t);
    setBar(next);
    setNow(t);
  };
  const doBuy = () => {
    const t = Date.now();
    setBar(buy(bar, selected, t));
    setNow(t);
  };

  const doHire = () => {
    const t = Date.now();
    const next = hire(bar, t);
    if (next === bar) return;
    setBar(next);
    setNow(t);
    setNaming(next.staff.length - 1); // on lui donne tout de suite un prénom
  };
  const doOpenGames = () => {
    const next = openGames(bar);
    if (next === bar) return;
    setBar(next);
    setSelected(null);
    setView("games");
  };
  const saveName = (name) => {
    setBar(naming === "bar" ? renameBar(bar, name) : renameStaff(bar, naming, name));
    setNaming(null);
  };
  const barName = bar.name || (firstName ? `Chez ${firstName}` : "Mon bar");
  const upcoming = nextHire(bar);
  const person = selected && selected.startsWith("staff") ? Number(selected.slice(5)) : null;
  const staffLabel = (i) => bar.staff[i] || STAFF[i].role;
  const pencil = (label, onClick) => (
    <button type="button" aria-label={label} title={label} onClick={onClick} style={{ background: "none", border: "none", padding: "6px", margin: "-6px 0", cursor: "pointer", display: "inline-flex", flexShrink: 0 }}>
      <NavIcon name="pencil" size={15} color={COLORS.inkSoft} />
    </button>
  );

  const obj = selected && OBJECT[selected];
  const lvl = obj ? levelOf(bar, obj.id) : 0;
  const sales = (n) => fmt(Math.round(obj.base * n * objectFactor(bar, obj.id) * staffFactor(bar))); // ce que l'objet rapporte avec l'équipe actuelle
  const price = obj ? priceOf(bar, obj.id) : null;
  const ok = obj ? canBuy(bar, obj.id) : false;
  const small = { fontSize: "13px", color: COLORS.inkSoft };

  return (
    <div style={{ padding: "8px 20px 28px", display: "flex", flexDirection: "column", flex: 1 }}>
      <PageHeader onBack={onBack} />
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", margin: "0 0 12px" }}>
        <div style={{ minWidth: 0 }}>
          <h1 style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "26px", lineHeight: 1.1, margin: 0, display: "flex", alignItems: "center", gap: "2px" }}>
            <span><BarLifeName /></span>
            <button type="button" aria-label="Règles" title="Règles" onClick={() => setRules(true)} style={{ background: "none", border: "none", padding: "6px", margin: "-6px 0", cursor: "pointer", display: "flex" }}>
              <NavIcon name="help-circle" size={20} color={COLORS.inkSoft} />
            </button>
          </h1>
          <div style={{ ...small, marginTop: "2px", display: "flex", alignItems: "center" }}>
            <span data-bar-title style={{ display: "flex", minWidth: 0, whiteSpace: "nowrap" }}>
              <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{barName}</span>
              <span style={{ flexShrink: 0, whiteSpace: "pre" }}>, niveau {barLevel(bar)}</span>
            </span>
            {pencil("Changer le nom du bar", () => setNaming("bar"))}
          </div>
        </div>
        <div style={{ position: "relative", textAlign: "right", flexShrink: 0 }}>
          <div data-bar-cash={Math.floor(bar.cash)} style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 900, fontSize: "24px", lineHeight: 1.1, color: YELLOW }}>{fmt(bar.cash)}</div>
          <div style={small}>{fmt(ratePerHour(bar))} par heure</div>
          {gain && <div key={gain.key} aria-hidden="true" style={{ position: "absolute", right: 0, top: "-4px", fontFamily: "'Urbanist', sans-serif", fontWeight: 900, fontSize: "20px", color: COLORS.amber, animation: "barGain 1.1s ease-out both", pointerEvents: "none" }}>+ {fmt(gain.n)}</div>}
        </div>
      </div>
      <PillTabs tabs={[{ key: "plan", label: "Plan" }, { key: "bar", label: "Bar" }, ...(bar.games ? [{ key: "games", label: "Jeux" }] : [])]} active={view} onChange={(v) => { setView(v); setSelected(null); }} marginBottom="0" />
      <div style={{ margin: "0 -20px" }}>
        {view === "plan" ? (
          <BarPlanScene bar={bar} onOpenBar={() => { setSelected(null); setView("bar"); }} gamesReady={gamesReady(bar)} gamesSelected={selected === "games"} onGames={() => (bar.games ? setView("games") : setSelected(selected === "games" ? null : "games"))} />
        ) : view === "games" ? (
          <GamesRoomScene bar={bar} selected={selected} onSelect={(id) => setSelected(selected === id ? null : id)} names={(id) => OBJECT[id].name} available={(id) => isAvailable(bar, id)} />
        ) : (
          <BarRoomScene bar={bar} party={!!party} selected={selected} onSelect={(id) => setSelected(selected === id ? null : id)} hiring={!!upcoming && upcoming.ready} names={(id) => (OBJECT[id] ? OBJECT[id].name : staffLabel(Number(id.slice(5))))} available={(id) => isAvailable(bar, id)} />
        )}
      </div>

      <div style={{ minHeight: "122px", paddingTop: "14px" }}>
        {selected === "games" ? (
          <>
            <div style={{ marginBottom: "12px" }}>
              <div style={{ fontWeight: 700, fontSize: "16px" }}>Salle de jeux</div>
              <div style={{ ...small, marginTop: "2px" }}>Des jeux payants, qui amènent du monde au bar</div>
            </div>
            <button type="button" data-bar-open={GAMES_ROOM.price} disabled={bar.cash < GAMES_ROOM.price} onClick={doOpenGames} style={{ width: "100%", padding: "14px", borderRadius: "10px", border: "none", background: bar.cash >= GAMES_ROOM.price ? YELLOW : COLORS.paperAlt, color: bar.cash >= GAMES_ROOM.price ? COLORS.paper : COLORS.inkSoft, fontFamily: "'Work Sans', sans-serif", fontWeight: 700, fontSize: "15.5px", cursor: bar.cash >= GAMES_ROOM.price ? "pointer" : "default" }}>
              {bar.cash >= GAMES_ROOM.price ? `Ouvrir pour ${fmt(GAMES_ROOM.price)}` : `Il manque ${fmt(Math.ceil(GAMES_ROOM.price - bar.cash))}`}
            </button>
          </>
        ) : person !== null ? (
          <>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", marginBottom: "12px" }}>
             <div>
              <div style={{ fontWeight: 700, fontSize: "16px", display: "flex", alignItems: "center", gap: "2px" }}>
                <span data-bar-person>{staffLabel(person)}</span>
                {person < bar.staff.length && pencil("Changer le prénom", () => setNaming(person))}
              </div>
              <div style={{ ...small, marginTop: "2px" }}>{person === 0 ? `Tient le bar, coûte ${STAFF[0].wage} par heure` : `Rapporte ${fmt(staffSales(bar, person))} par heure, coûte ${STAFF[person].wage}`}</div>
              {person > 0 && <div style={{ ...small, marginTop: "2px" }}>{person < bar.staff.length ? `La caisse tourne ${capHours(bar)} heures` : `La caisse tournera ${capHours(bar) + HOURS_PER_STAFF} heures au lieu de ${capHours(bar)}`}</div>}
             </div>
             {person > 0 && (
               <div style={{ textAlign: "right", flexShrink: 0 }}>
                 <div data-bar-profit style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 900, fontSize: "20px", lineHeight: 1.1, color: COLORS.amber }}>+ {fmt(staffSales(bar, person) - STAFF[person].wage)}</div>
                 <div style={small}>par heure</div>
               </div>
             )}
            </div>
            {person >= bar.staff.length && upcoming && (
              <button type="button" data-bar-hire={upcoming.price} disabled={bar.cash < upcoming.price} onClick={doHire} style={{ width: "100%", padding: "14px", borderRadius: "10px", border: "none", background: bar.cash >= upcoming.price ? YELLOW : COLORS.paperAlt, color: bar.cash >= upcoming.price ? COLORS.paper : COLORS.inkSoft, fontFamily: "'Work Sans', sans-serif", fontWeight: 700, fontSize: "15.5px", cursor: bar.cash >= upcoming.price ? "pointer" : "default" }}>
                {bar.cash >= upcoming.price ? `Engager pour ${fmt(upcoming.price)}` : `Il manque ${fmt(Math.ceil(upcoming.price - bar.cash))}`}
              </button>
            )}
          </>
        ) : obj ? (
          <>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", marginBottom: "12px" }}>
              <div>
                <div style={{ fontWeight: 700, fontSize: "16px" }}>{obj.name}</div>
                <div style={{ ...small, marginTop: "2px" }}>{lvl === 0 ? `Rapporte ${sales(1)} par heure` : price === null ? `Rapporte ${sales(lvl)} par heure` : `Rapporte ${sales(lvl)} par heure, puis ${sales(lvl + 1)}`}</div>
                {obj.game && <div style={{ ...small, marginTop: "2px" }}>{lvl === 0 ? "Fera vendre" : "Fait vendre"} {Math.round(CROWD_BONUS * 100)} % de plus au bar</div>}
              </div>
              <div role="img" aria-label={`Niveau ${lvl} sur ${MAX_LEVEL}`} style={{ display: "flex", gap: "5px", flexShrink: 0 }}>
                {Array.from({ length: MAX_LEVEL }, (_, i) => <span key={i} style={{ width: "10px", height: "10px", borderRadius: "50%", background: i < lvl ? COLORS.amber : COLORS.paperAlt }} />)}
              </div>
            </div>
            {price === null ? (
              <div style={{ textAlign: "center", fontWeight: 700, fontSize: "14.5px", color: COLORS.amber, padding: "13px 0" }}>Niveau maximum</div>
            ) : (
              <button type="button" data-bar-buy={price} disabled={!ok} onClick={doBuy} style={{ width: "100%", padding: "14px", borderRadius: "10px", border: "none", background: ok ? YELLOW : COLORS.paperAlt, color: ok ? COLORS.paper : COLORS.inkSoft, fontFamily: "'Work Sans', sans-serif", fontWeight: 700, fontSize: "15.5px", cursor: ok ? "pointer" : "default" }}>
                {ok ? `${lvl === 0 ? "Installer" : "Améliorer"} pour ${fmt(price)}` : `Il manque ${fmt(Math.ceil(price - bar.cash))}`}
              </button>
            )}
          </>
        ) : past ? (
          <>
            <div style={{ ...small, textAlign: "center", marginBottom: "10px" }}>
              <span style={{ color: COLORS.ink, fontWeight: 700 }}>« {past.title} »</span> a rempli ton bar
            </div>
            <button type="button" data-bar-event={eventBonus(bar, past)} onClick={doCollectEvent} style={{ width: "100%", padding: "14px", borderRadius: "10px", border: "none", background: YELLOW, color: COLORS.paper, fontFamily: "'Work Sans', sans-serif", fontWeight: 700, fontSize: "16px", cursor: "pointer" }}>
              Encaisser {fmt(eventBonus(bar, past))}
            </button>
          </>
        ) : (
          <>
            {party && (
              <div data-bar-now style={{ ...small, textAlign: "center", marginBottom: "10px" }}>
                <span style={{ color: COLORS.ink, fontWeight: 700 }}>« {party.title} »</span> : <span style={{ color: COLORS.amber, fontWeight: 700, whiteSpace: "nowrap" }}>ventes × {String(eventFactor(party)).replace(".", ",")}</span>
                <br />
                {eventFull(party) ? "Tu encaisses ce gain à la fin de l'événement" : `Checke le lieu pour passer à × ${eventMax(party)}`}
              </div>
            )}
            {!party && <div style={{ ...small, textAlign: "center", marginBottom: "10px", color: full ? COLORS.pinkFluo : COLORS.inkSoft, fontWeight: full ? 700 : 400 }}>
              {full ? "La caisse est pleine !" : isComplete(bar) ? "Ton bar est au maximum !" : view === "bar" ? "Touche un objet pour l'améliorer" : view === "games" ? "Touche un jeu pour l'améliorer" : bar.games ? "Touche une pièce pour y entrer" : "Touche le Bar pour y entrer"}
            </div>}
            <PrimaryButton onClick={doCollect} disabled={pending < 1} style={{ width: "100%" }}><span data-bar-pending={pending}>{pending < 1 ? "La caisse se remplit" : `Encaisser ${fmt(pending)}`}</span></PrimaryButton>
          </>
        )}
      </div>
      {rules && <RulesSheet onClose={() => setRules(false)} />}
      {naming !== null && <NameSheet key={naming} title={naming === "bar" ? "Le nom de ton bar" : "Son prénom"} value={naming === "bar" ? bar.name : bar.staff[naming]} onSave={saveName} onClose={() => setNaming(null)} />}
      <style>{`
        @keyframes barGain { 0% { opacity: 0; transform: translateY(8px); } 20% { opacity: 1; } 100% { opacity: 0; transform: translateY(-26px); } }
        @media (prefers-reduced-motion: reduce) { @keyframes barGain { 0%, 90% { opacity: 1; } 100% { opacity: 0; } } }
      `}</style>
      <PageFooterNav onBack={onBack} />
    </div>
  );
}
