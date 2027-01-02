// ============================================================
// BarLife (BibaPlay) : l'essai du jeu du bar qui grandit (Mehdi, 2026-12-31). Règles : docs/JEU-DU-BAR.md ; calcul : barLife.js ; dessins : BarLifeScenes.jsx.
// Trois vues (Plan, Bar, Jeux une fois la salle ouverte), la caisse qui se remplit même app fermée, 12 objets à améliorer. La partie est gardée sur l'appareil ET sur le serveur (data/barLifeSave.js) ; la société, la banque et les dividendes : BarLifeCompany.jsx.
// Affiché dans BibaPlay depuis le 2026-12-31 (avant : caché) ; son état, sa place, son nom et son texte se règlent dans la Gestion (table `play_games`, clé `barLife`).
// Pour le retirer : supprimer ce fichier, BarLifeScenes.jsx, BarLifeGamesRoom.jsx et barLife.js, puis les lignes « barLife » / « BarLife » de App.jsx, bottomNav.js et BibaPlayHubScreen.jsx.
// ============================================================
import React, { useEffect, useRef, useState } from "react";
import { thousands } from "../thousands.js";
import { COLORS } from "../constants.js";
import { PageHeader, PageFooterNav, PrimaryButton } from "./ui.jsx";
import { PillTabs } from "./PillTabs.jsx";
import { BarPlanScene, BarRoomScene } from "./BarLifeScenes.jsx";
import { KitchenScene, TerraceScene } from "./BarLifeFizzRooms.jsx";
import { loadFizzAmounts, useFizzAmounts } from "../data/fizzAmounts.js";
import { currentUserId, loadServerBar, openServerCompany, repayServerLoan, saveServerBar, takeServerDividend } from "../data/barLifeSave.js";
import { BarMenu } from "./BarLifeMenu.jsx";
import { loadMyBarMenu, menuPoints } from "../data/barLifeMenu.js";
import { notify } from "./MessageToast.jsx";
import { GamesRoomScene } from "./BarLifeGamesRoom.jsx";
import { usePlayGames } from "../data/playGames.js";
import { loadMyBarEvents } from "../data/barLifeEvents.js";
import { NavIcon } from "./icons.jsx";
import { LakeBar, LakePanel, openVotes } from "./BarLifeLake.jsx";
import { BarVisits } from "./BarLifeVisit.jsx";
import { loadMyTips } from "../data/barLifeVisit.js";
import { useLake } from "../data/lake.js";
import { Help, RulesSheet } from "./BarLifeRules.jsx";
import { BubbleHead, SceneBubble } from "./SceneBubble.jsx";
import { Fizz } from "./FizzAmount.jsx";
import { DartFeverBar } from "./DartFever.jsx";
import { DartDisc } from "./DartPlay.jsx";
import { PoolBar } from "./ThePoolGame.jsx";
import { PoolDisc } from "./PoolPlay.jsx";
import { PinballBar } from "./ThePinballGame.jsx";
import { PinballDisc } from "./PinballPlay.jsx";
import { CLIENTS } from "../darts.js";
import { BarService, ServiceButton } from "./BarService.jsx";
import { FoundScreen, GroupCheer, MoneySheet } from "./BarLifeCompany.jsx";
import { BeerTab, beerLines } from "./BarLifeBeer.jsx";
import { beerPending, beerRate } from "../barBeer.js";
import { factorOf, liveMatch, matchToCollect, setClub } from "../barMatch.js";
import { loadClubMatches, loadClubs } from "../data/football.js";
import { ClubSheet, MatchCard, BarEffects, BeerGain, Dots, CityScene, DailyCard, DistrictPanel, Guards, TroubleCard, TroubleLog, signed, MoneyButton, SoldBars, ThemeBar, groupName } from "./BarLifeCity.jsx";
import { THEME, barFull, barPending, barRate, barSales } from "../barCity.js";
import { TROUBLE } from "../barTrouble.js";
import { chooseClub, collectMatch, prepareMatch, stadiumBar, addBeerStyle, brewBeer, collectBeer, redrawBeer, applyDividends, buyWalls, applyTips, answerTrouble, buyGuard, checkTrouble, payLosses, CROWD_BONUS, FIZZ_ROOMS, GAMES_ROOM, HOURS_PER_STAFF, MAX_LEVEL, NAME_MAX, OBJECT, OBJECTS, ROOM_STAFF, STAFF, barLevel, buy, applyNet, capHours, buyCityItem, cityBar, cleanName, collect, collectAll, collectCityBar, collectEvent, crewReady, currentEvent, dailyOf, decide, dismissCity, eventBonus, eventFactor, eventFull, eventMax, eventToCollect, gamesReady, groupProgress, hasRoom, hire, hireCity, hireCrew, isAvailable, isComplete, isFull, isMaxed, levelOf, newBar, nextHire, objectFactor, openCityBar, openGames, pendingAt, priceOf, ratePerHour, readBar, renameBar, renameCityBar, renameCityCrew, renameCrew, renameGroup, renameStaff, sellBar, sellCityItem, staffFactor, staffSales, withMenu, foundCompany, isFounded, nextOpening, openRoom, endService, clientPrize, clientsWon, winClient } from "../barLife.js";

const NAVY = "#0D1B2A";
const GREEN = COLORS.amber;
const BAR_KEY = "bibamus.barlife.v1";
const fmt = (n) => thousands(Math.floor(n));

const safe = (fn, fallback) => {
  try {
    return fn();
  } catch {
    return fallback; // stockage indisponible : sans importance
  }
};
const OWNER_KEY = "bibamus.barlife.owner"; // le compte à qui appartient la partie de cet appareil
const REV_KEY = "bibamus.barlife.rev"; // la dernière version enregistrée sur le serveur depuis cet appareil
const getItem = (key) => safe(() => localStorage.getItem(key), null);
const setItem = (key, value) => safe(() => localStorage.setItem(key, String(value)));
let clockOffset = 0; // écart avec l'heure du serveur : avancer l'horloge du téléphone ne remplit pas la caisse
const clock = () => Date.now() + clockOffset;
const load = () => safe(() => readBar(JSON.parse(localStorage.getItem(BAR_KEY)), clock()), null);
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
function NameSheet({ title, value, note = null, onSave, onClose }) {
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
        <input aria-label={title} autoFocus value={text} placeholder={`${NAME_MAX} caractères max.`} maxLength={NAME_MAX} autoComplete="off" onChange={(e) => setText(e.target.value)} style={{ width: "100%", boxSizing: "border-box", padding: "12px", fontSize: "16px", fontFamily: "'Work Sans', sans-serif", fontWeight: 600, color: COLORS.ink, background: NAVY, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "10px", outline: "none", marginBottom: "12px" }} />
        {note && <div style={{ fontSize: "13px", color: COLORS.inkSoft, marginBottom: "12px" }}>{note}</div>}
        <PrimaryButton disabled={!ok} style={{ width: "100%" }}>Valider</PrimaryButton>
      </form>
    </div>
  );
}

// La partie : celle de l'appareil tout de suite, puis celle du serveur. Règles à l'ouverture : la partie de l'appareil gagne si elle part de la dernière version enregistrée
// (ou si elle n'a jamais été enregistrée et qu'elle est plus avancée) ; sinon, celle du serveur (jouée sur un autre appareil). Une partie d'un autre compte n'est jamais reprise.
const SAVE_DELAY = 1200;
function useBarSave() {
  const [bar, setBar] = useState(null); // null = en train de lire
  const [balance, setBalance] = useState(null); // mon portefeuille privé ; null = serveur absent
  const [company, setCompany] = useState(null); // ma société vue du serveur : { opened, debt, dividends, taken } ; null = serveur absent
  const [guest, setGuest] = useState(false); // pas de compte connecté
  const [tries, setTries] = useState(0);
  const net = useRef({ on: false, rev: 0, sent: "", timer: null, busy: false });
  const latest = useRef(null);
  latest.current = bar;

  useEffect(() => {
    let alive = true;
    (async () => {
      const user = await currentUserId();
      const srv = await Promise.race([user ? loadServerBar() : null, new Promise((done) => setTimeout(() => done(null), 5000))]);
      if (!alive) return;
      setGuest(!user);
      if (srv && Number.isFinite(srv.now)) clockOffset = Math.abs(srv.now - Date.now()) > 60000 ? srv.now - Date.now() : 0;
      const owner = getItem(OWNER_KEY);
      const mine = !owner || !user || owner === user;
      const local = mine ? load() : null;
      let chosen = local;
      if (srv) {
        const saved = srv.state ? readBar(srv.state, clock()) : null;
        const known = mine ? getItem(REV_KEY) : null;
        if (saved && !(local && (known === null ? groupProgress(local) > groupProgress(saved) : Number(known) === srv.rev))) chosen = saved;
        net.current = { ...net.current, on: true, rev: srv.rev, sent: chosen === saved && saved ? JSON.stringify(saved) : "" };
        setItem(REV_KEY, srv.rev);
        setBalance(srv.balance);
        setCompany(srv.company || null);
      }
      if (user) setItem(OWNER_KEY, user);
      const start = chosen || newBar(clock());
      setBar(srv && srv.company && isFounded(start) ? applyDividends(start, srv.company.dividends) : start);
    })();
    return () => {
      alive = false;
    };
  }, [tries]);

  const push = async () => {
    const n = net.current;
    clearTimeout(n.timer);
    n.timer = null;
    const text = JSON.stringify(latest.current);
    if (!n.on || n.busy || !latest.current || !isFounded(latest.current) || text === n.sent) return;
    n.busy = true;
    const res = await saveServerBar(latest.current, n.rev);
    n.busy = false;
    if (!res) return; // réseau absent : la partie reste sur l'appareil, le prochain changement réessaie
    n.rev = res.rev;
    setItem(REV_KEY, res.rev);
    if (res.ok) {
      n.sent = text;
      if (JSON.stringify(latest.current) !== text) push(); // un changement pendant l'envoi
      return;
    }
    const other = readBar(res.state, clock()); // un autre appareil a joué entre-temps : on reprend sa partie
    if (other) {
      n.sent = JSON.stringify(other);
      setBar(other);
    }
  };
  const pushRef = useRef(push);
  pushRef.current = push;
  useEffect(() => {
    if (!bar || !isFounded(bar)) return; // une société pas encore créée ne s'enregistre pas
    save(bar);
    clearTimeout(net.current.timer);
    net.current.timer = setTimeout(() => pushRef.current(), SAVE_DELAY);
  }, [bar]);
  // En quittant le jeu ou l'app : enregistrer tout de suite.
  useEffect(() => {
    const flush = () => document.visibilityState === "hidden" && pushRef.current();
    document.addEventListener("visibilitychange", flush);
    return () => {
      document.removeEventListener("visibilitychange", flush);
      pushRef.current();
    };
  }, []);
  return { bar, setBar, balance, setBalance, company, setCompany, guest, retry: () => { setBar(null); setTries((n) => n + 1); }, flush: () => pushRef.current() };
}

let comeBack = null; // en ouvrant une fiche depuis la carte : l'étagère et la boisson à retrouver au retour
// Les jeux du bar qui se jouent pour de vrai, dans l'ordre de leurs icônes sous « Encaisser ».
const BAR_GAMES = {
  darts: { Disc: DartDisc, Screen: DartFeverBar, title: "Dart Fever", label: "Jouer aux fléchettes" },
  pool: { Disc: PoolDisc, Screen: PoolBar, title: "The Pool Game", label: "Jouer au billard" },
  pinball: { Disc: PinballDisc, Screen: PinballBar, title: "The Pinball Game", label: "Jouer au flipper" },
};

export function BarLifeScreen({ onBack, firstName, onOpenDrink, onDiscover, startOnLake = false }) {
  const store = useBarSave();
  if (!store.bar) {
    return (
      <div style={{ padding: "8px 20px 28px", display: "flex", flexDirection: "column", flex: 1 }}>
        <PageHeader onBack={onBack} />
        <p style={{ fontSize: "13px", color: COLORS.inkSoft, textAlign: "center", marginTop: "40px" }}>Ouverture du bar...</p>
      </div>
    );
  }
  if (!isFounded(store.bar)) return <Founding {...store} onBack={onBack} />;
  return <BarLifeGame {...store} onBack={onBack} firstName={firstName} onOpenDrink={onOpenDrink} onDiscover={onDiscover} startOnLake={startOnLake} />;
}

// Ce que le serveur répond quand il refuse une ouverture.
const WHY = { debt: "Rembourse d'abord la banque.", fizz: "Ton FizzWallet ne suffit plus.", again: "Ta société a changé sur un autre appareil.\nRouvre le jeu pour la retrouver." };
const OFFLINE = "Connexion impossible.\nRéessaie dans un instant.";

// La création de la société. `company.opened` > 0 sans partie : elle est déjà payée, il ne reste qu'à la nommer.
function Founding({ setBar, balance, setBalance, company, setCompany, guest, retry, onBack }) {
  const gameName = usePlayGames().names.barLife;
  const amounts = useFizzAmounts();
  const paid = !!company && company.opened > 0;
  const found = async (name, own) => {
    let now = company;
    if (!paid) {
      const res = await openServerCompany(1, own);
      if (!res) return notify(OFFLINE);
      setBalance(res.balance);
      setCompany(res.company);
      now = res.company;
      if (!res.ok && res.why !== "again") return notify(WHY[res.why] || OFFLINE);
    }
    setBar((b) => {
      const next = foundCompany(b, name, amounts.open_1, clock());
      return { ...next, city: { ...next.city, dividends: now.dividends } };
    });
  };
  return <FoundScreen onBack={onBack} name={gameName || <BarLifeName />} balance={company ? balance : null} guest={guest} amounts={amounts} paid={paid} onFound={found} onRetry={retry} />;
}

function BarLifeGame({ bar, setBar, balance, setBalance, company, setCompany, flush, onBack, firstName, onOpenDrink, onDiscover, startOnLake }) {
  const gameName = usePlayGames().names.barLife; // le nom réglé dans la Gestion, s'il y en a un
  const [now, setNow] = useState(() => clock());
  // Où je suis : la ville ("city"), le bar classique ("classic") ou un bar à thème (son id). Un groupe de plusieurs bars s'ouvre sur la ville.
  const [place, setPlace] = useState(() => (comeBack ? comeBack.place : startOnLake || bar.gone || bar.city.bars.length > 0 ? "city" : "classic"));
  const [view, setView] = useState(() => (comeBack ? "menu" : place === "city" ? "city" : "bar"));
  const [district, setDistrict] = useState(() => (startOnLake && !comeBack ? "lake" : null));
  // Le bar commun du Lac.
  const [me, setMe] = useState(null);
  useEffect(() => {
    currentUserId().then(setMe);
  }, []);
  const lake = useLake(place === "lake" || (place === "city" && district === "lake"));
  const [lakeBusy, setLakeBusy] = useState(false);
  const [invitees, setInvitees] = useState(null); // les deux Bibax choisis, en attendant le nom du bar
  const net = lake.view ? lake.view.net : null;
  useEffect(() => {
    if (net !== null && net !== bar.city.net) setBar((b) => applyNet(b, net));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [net, bar.cash]);
  const lakeFizz = lake.view ? lake.view.fizz : null;
  useEffect(() => {
    if (lakeFizz !== null) setBalance((b) => (b === null ? b : lakeFizz));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lakeFizz]);
  // Lance une action du Lac ; rend vrai si elle a réussi. Mon argent est d'abord enregistré : c'est là que le serveur vérifie l'apport.
  const lakeAct = async (name, ...args) => {
    if (lakeBusy) return false;
    setLakeBusy(true);
    if (name === "create" || name === "answer") await flush();
    const error = await lake.run(name, ...args);
    setLakeBusy(false);
    if (error) notify(error);
    return !error;
  };
  const lakeBar = lake.view && lake.view.bar && lake.view.bar.status === "open" ? lake.view.bar : null;
  // La carte des boissons : lue à l'ouverture du jeu (elle paie la collection terminée) ; ses points comptent dans les ventes.
  const [menu, setMenu] = useState(null);
  const [menuFailed, setMenuFailed] = useState(false);
  const [shelf, setShelf] = useState(() => comeBack && comeBack.shelf);
  const [seen] = useState(() => comeBack && comeBack.drink); // la boisson dont je reviens
  useEffect(() => {
    comeBack = null;
    let alive = true;
    Promise.all([loadMyBarMenu(), loadFizzAmounts()]).then(([m, { collection }]) => {
      if (!alive) return;
      setMenuFailed(!m);
      if (!m) return;
      setMenu(m);
      setBalance((b) => (b === null ? b : m.balance));
      setBar((b) => withMenu(b, menuPoints(m.items), clock()));
      if (m.won) notify(`Collection terminée : ${m.won}.${collection > 0 ? `\n+ ${collection} Fizz` : ""}`, "info");
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const leaveTo = (go, drink = null) => {
    comeBack = { shelf, place, drink };
    go();
  };
  const [selected, setSelected] = useState(null);
  const [gain, setGain] = useState(null); // { n, key } : le montant qui vient d'être encaissé
  const gainTimer = useRef(null);
  const [rules, setRules] = useState(false);
  const [naming, setNaming] = useState(() => (bar.name || bar.gone ? null : "bar")); // "bar", ou le numéro de la personne à nommer ; un bar sans nom le demande à l'ouverture

  // La caisse avance chaque seconde à l'écran ; au retour dans l'app, elle rattrape le temps passé.
  useEffect(() => {
    const tick = () => setNow(clock());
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
  // Les pourboires reçus : lus à l'ouverture et au retour dans l'app.
  const latestBar = useRef(bar);
  latestBar.current = bar;
  useEffect(() => {
    let alive = true;
    const read = () => document.visibilityState === "visible" && loadMyTips().then((total) => {
      if (!alive) return;
      const before = latestBar.current;
      const after = applyTips(before, total);
      if (after === before) return;
      const n = after.city.tips - before.city.tips;
      setBar((b) => applyTips(b, total));
      notify(`${n > 1 ? `${n} pourboires reçus` : "Un pourboire reçu"} de tes Bibax !\n+ ${fmt(after.cash - before.cash)} Fizz`, "info");
    });
    read();
    document.addEventListener("visibilitychange", read);
    return () => {
      alive = false;
      document.removeEventListener("visibilitychange", read);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
    showGain(next.cash - bar.cash, clock());
    setBar(next);
  };

  const amounts = useFizzAmounts();
  const priceOfRoom = (room) => amounts[`price_${room}`];
  // Le service : ouvrir le bar et servir soi-même (BarService.jsx).
  const [serving, setServing] = useState(false);
  const doService = (g) => {
    const before = latestBar.current;
    const next = endService(before, g, clock());
    setBar(next);
    setNow(clock());
    return next.cash - before.cash;
  };

  // Les jeux du bar : dès que les fléchettes, le billard ou le flipper sont installés, on y joue contre les clients.
  const [barGame, setBarGame] = useState(null); // "darts", "pool" ou "pinball"
  const playable = bar.gone ? [] : Object.keys(BAR_GAMES).filter((k) => levelOf(bar, k) > 0);
  const doBeat = (client) => {
    const before = latestBar.current;
    const next = winClient(before, barGame, client, clock());
    setBar(next);
    return next.cash - before.cash;
  };

  const pending = pendingAt(bar, now);
  const full = isFull(bar, now);
  const doCollect = () => {
    const t = clock();
    const next = collect(bar, t);
    if (next === bar) return;
    showGain(next.cash - bar.cash, t);
    setBar(next);
    setNow(t);
  };
  const doBuy = () => {
    const t = clock();
    setBar(buy(bar, selected, t));
    setNow(t);
  };

  const doHire = () => {
    const t = clock();
    const next = crewRoom ? hireCrew(bar, crewRoom, t) : hire(bar, t);
    if (next === bar) return;
    setBar(next);
    setNow(t);
    setNaming(crewRoom || next.staff.length - 1); // on lui donne tout de suite un prénom
  };
  const doOpenRoom = (room) => {
    const next = openRoom(bar, room, priceOfRoom(room));
    if (next === bar) return;
    setBar(next);
    setSelected(null);
    setView(room);
  };
  const doOpenGames = () => {
    const next = openGames(bar);
    if (next === bar) return;
    setBar(next);
    setSelected(null);
    setView("games");
  };
  // La ville.
  const themed = cityBar(bar, place);
  const onLake = place === "lake" && lakeBar && me ? lakeBar : null;
  const inCity = place === "city" || (place !== "classic" && !themed && !onLake);
  const lakeVotes = openVotes(lake.view, me);
  const lakeSpot = lake.view && me ? (lake.view.bar ? { name: lake.view.bar.name, sub: lakeBar ? "À trois" : "Bientôt", open: !!lakeBar, alert: lakeVotes > 0 } : { name: "Le Lac", sub: "Un bar à trois", open: false, alert: lake.view.invitations.length > 0 }) : null;
  const goCity = () => {
    setPlace("city");
    setView("city");
    setSelected(null);
    setDistrict(null);
  };
  const enter = (id) => {
    setPlace(id);
    setView(id === "classic" ? "bar" : id === "lake" ? "lakebar" : "theme");
    setSelected(null);
  };
  const act = (next) => {
    if (next === bar) return false;
    setBar(next);
    setNow(clock());
    return true;
  };
  // Ouvrir un bar : le serveur prend l'apport privé (et note le prêt), puis la société paie le bar. Déjà payé mais pas encore ouvert : on ne repaie pas.
  const openPaid = !!company && company.opened > bar.city.opened;
  const doOpenBar = async (theme, own, buyIt) => {
    if (openCityBar(bar, theme, district, clock(), buyIt) === bar) return;
    if (!openPaid) {
      const res = await openServerCompany(nextOpening(bar), own);
      if (!res) return notify(OFFLINE);
      setBalance(res.balance);
      setCompany(res.company);
      if (!res.ok) return notify(WHY[res.why] || OFFLINE);
    }
    const next = openCityBar(latestBar.current, theme, district, clock(), buyIt);
    if (!act(next)) return;
    const made = next.city.bars[next.city.bars.length - 1];
    enter(made.id);
    setNaming(`city:${made.id}`); // on lui donne tout de suite un nom
  };
  // Mes deux caisses : les dividendes et la banque. L'argent de la société est d'abord enregistré : c'est là que le serveur vérifie.
  const [money, setMoney] = useState(false);
  const doDividend = async () => {
    await flush();
    const res = await takeServerDividend();
    if (!res) return notify(OFFLINE);
    setBalance(res.balance);
    setCompany(res.company);
    setBar((b) => applyDividends(b, res.company.dividends));
    if (!res.ok) notify(res.why === "cash" ? "Ta société n'a pas assez de Fizz." : "Les dividendes de la semaine sont déjà sortis.");
  };
  const doRepay = async (n) => {
    const res = await repayServerLoan(n);
    if (!res) return notify(OFFLINE);
    setBalance(res.balance);
    setCompany(res.company);
  };
  const cheering = bar.city.big && !bar.city.cheer; // le troisième bar vient d'ouvrir
  const doSellBar = (id) => {
    const next = sellBar(bar, id, clock());
    if (!act(next)) return;
    showGain(next.cash - bar.cash, clock());
    setDistrict(null);
  };
  const doCollectCity = (next) => act(next) && showGain(next.cash - bar.cash, clock());
  const allPending = pending + bar.city.bars.reduce((n, b) => n + barPending(b, now), 0) + beerPending(bar.city.beer, now);
  const allRate = ratePerHour(bar) + bar.city.bars.reduce((n, b) => n + barRate(b), 0) + beerRate(bar.city.beer, now);
  const daily = dailyOf(bar, now);
  const doDecide = (choice) => {
    const next = decide(bar, choice, clock());
    if (!act(next)) return;
    if (next.cash !== bar.cash) showGain(next.cash - bar.cash, clock());
    if (daily[choice][1] === "bet") {
      const l = next.city.trouble.log[next.city.trouble.log.length - 1];
      notify(`${l.text}\n${l.out === "win" ? "+" : "−"} ${fmt(l.n)} Fizz`, l.out === "win" ? "info" : "error");
    }
  };
  // Les imprévus : vérifiés à l'ouverture, puis chaque minute. Les pertes d'un bar mal placé se paient à l'ouverture.
  const { issue } = bar.city.trouble;
  const minute = Math.floor(now / 60000);
  const openedAt = useRef(minute);
  useEffect(() => {
    const next = checkTrouble(minute === openedAt.current ? payLosses(bar, clock()) : bar, clock());
    if (next === bar) return;
    setBar(next);
    const l = next.city.trouble.log[next.city.trouble.log.length - 1];
    if (next.city.trouble.log !== bar.city.trouble.log && l.out === "shield") notify(`${l.text} : évité grâce à ta protection.`, "info");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [minute]);
  const doAnswer = (choice) => {
    const next = answerTrouble(bar, choice, clock());
    if (act(next) && next.cash !== bar.cash) showGain(next.cash - bar.cash, clock());
  };
  const troubleCard = issue && TROUBLE[issue.id] && (issue.barId === "classic" ? !bar.gone : cityBar(bar, issue.barId)) ? <TroubleCard bar={bar} now={now} name={issue.barId === "classic" ? bar.name || "Mon bar" : cityBar(bar, issue.barId).name || THEME[cityBar(bar, issue.barId).theme].name} onAnswer={doAnswer} /> : null;
  // Un point rose sur « Ville » quand la décision du jour ou un imprévu attend.
  const stadium = stadiumBar(bar);
  const live = stadium ? liveMatch(now) : null;
  const playing = live && live.from >= stadium.opened ? live : null;
  const matchNow = stadium && (matchToCollect(stadium, now) || null);
  // Mon club : ses vrais matchs, relus à l'ouverture et toutes les 10 minutes. Sans réponse, le bloc attend : pas de match inventé à la place.
  const clubName = stadium && bar.city.club ? bar.city.club.name : null;
  const [clubs, setClubs] = useState([]);
  const [choosing, setChoosing] = useState(false);
  const [, setClubRead] = useState(0);
  const since = clubName ? bar.city.club.since : 0;
  const hasStadium = !!stadium;
  useEffect(() => {
    if (hasStadium) loadClubs().then(setClubs);
  }, [hasStadium]);
  const loadedClub = useRef("");
  const tenMinutes = Math.floor(now / 600000);
  useEffect(() => {
    if (!clubName) return setClub(null);
    let alive = true;
    if (loadedClub.current !== `${clubName}${since}`) setClub({ name: clubName, since });
    loadClubMatches(clubName).then((list) => {
      if (alive && list) {
        setClub({ name: clubName, since }, list);
        loadedClub.current = `${clubName}${since}`;
        setClubRead((n) => n + 1); // les matchs sont gardés hors de React (barMatch.js) : redessiner
      }
    });
    return () => {
      alive = false;
    };
  }, [clubName, since, tenMinutes]);
  const pickClub = (name) => {
    setChoosing(false);
    if (name === clubName) return;
    if (!act(chooseClub(bar, name, clock()))) notify("Tu pourras changer de club après le match.");
  };
  const matchCard = (short) => <MatchCard club={clubName} onClub={clubs.length > 0 || clubName ? () => setChoosing(true) : null} short={short} b={stadium} now={now} cash={bar.cash} onPrepare={() => act(prepareMatch(bar, clock()))} onCollect={() => doCollectCity(collectMatch(bar, clock()))} />;
  const cityTab = { key: "city", label: "Ville", badge: (daily || troubleCard || matchNow || (lakeVotes > 0 && !onLake)) && !inCity ? <span data-daily-dot style={{ position: "absolute", top: "-4px", right: "4px", width: "11px", height: "11px", borderRadius: "50%", background: COLORS.pinkFluo, border: `2px solid ${COLORS.paper}` }} /> : null };
  const anyFull = (full && !bar.gone) || bar.city.bars.some((b) => barFull(b, now));
  const nameOf = (b) => b.name || THEME[b.theme].name;
  const namingCity = typeof naming === "string" && naming.startsWith("city:") ? naming.slice(5) : null;
  const namingCrew = themed && typeof naming === "string" && naming.startsWith("crew:") ? naming.slice(5) : null;
  const saveName = (name) => {
    if (naming === "lake-new" || naming === "lake") {
      setNaming(null);
      if (naming === "lake") lakeAct("rename", name);
      else lakeAct("create", name, invitees[0], invitees[1]);
      return;
    }
    if (namingCrew) {
      setBar(renameCityCrew(bar, themed.id, namingCrew, name));
      return setNaming(null);
    }
    if (naming === "group" || namingCity) {
      setBar(namingCity ? renameCityBar(bar, namingCity, name) : renameGroup(bar, name));
      return setNaming(null);
    }
    if (naming === "bar") {
      setBar(renameBar(bar, name));
      return setNaming(!bar.name && bar.staff[0] === "" ? 0 : null); // un bar tout neuf : on nomme aussi son barman
    }
    setBar(ROOM_STAFF[naming] ? renameCrew(bar, naming, name) : renameStaff(bar, naming, name));
    setNaming(null);
  };
  const barName = bar.name || (firstName ? `Chez ${firstName}` : "Mon bar");
  const upcoming = nextHire(bar);
  const person = selected && selected.startsWith("staff") ? Number(selected.slice(5)) : null;
  const staffLabel = (i) => bar.staff[i] || STAFF[i].role;
  // La personne choisie : quelqu'un du Bar (staff0, staff1…) ou d'une pièce (crew_terrace, crew_kitchen).
  const crewRoom = selected && selected.startsWith("crew_") ? selected.slice(5) : null;
  const who = crewRoom
    ? { ...ROOM_STAFF[crewRoom], key: crewRoom, hired: bar.crew[crewRoom] !== undefined, name: bar.crew[crewRoom], sales: staffSales(bar, 1) }
    : person !== null
      ? { ...STAFF[person], key: person, hired: person < bar.staff.length, name: bar.staff[person], sales: staffSales(bar, person) }
      : null;
  const roomProps = (room) => ({ bar, selected, onSelect: (id) => setSelected(selected === id ? null : id), hiring: crewReady(bar, room), names: (id) => (OBJECT[id] ? OBJECT[id].name : bar.crew[room] || ROOM_STAFF[room].role), available: (id) => isAvailable(bar, id) });
  const pencil = (label, onClick) => (
    <button type="button" aria-label={label} title={label} onClick={onClick} style={{ background: "none", border: "none", padding: "6px", margin: "-6px 0", cursor: "pointer", display: "inline-flex", flexShrink: 0 }}>
      <NavIcon name="pencil" size={15} color={COLORS.inkSoft} />
    </button>
  );

  const obj = selected && OBJECT[selected];
  const inRoom = ["bar", "terrace", "kitchen", "games"].includes(view);
  const nextUp = Math.min(...OBJECTS.filter((o) => (o.room || "bar") === view && levelOf(bar, o.id) > 0).map((o) => priceOf(bar, o.id) ?? Infinity)); // l'amélioration la moins chère de la pièce
  const freeSpots = OBJECTS.some((o) => (o.room || "bar") === view && levelOf(bar, o.id) === 0);
  const lvl = obj ? levelOf(bar, obj.id) : 0;
  const sales = (n) => fmt(Math.round(obj.base * n * objectFactor(bar, obj.id) * staffFactor(bar))); // ce que l'objet rapporte avec l'équipe actuelle
  const price = obj ? priceOf(bar, obj.id) : null;
  const small = { fontSize: "13px", color: COLORS.inkSoft };

  // La bulle : la personne ou l'objet touché dans une pièce.
  // Ma bière, touchée sur son étagère.
  const beerRateNow = beerRate(bar.city.beer, now);
  const beerOn = selected === "beer" && beerRateNow > 0;
  const bubble = beerOn ? <BubbleHead name={bar.city.beer.name} side={<BeerGain n={beerRate(bar.city.beer, now, "classic")} />} lines={beerLines(bar.city.beer, now, groupName(bar, firstName))} /> : who ? (
    <>
      <BubbleHead
        name={<span style={{ display: "flex", alignItems: "center", gap: "2px" }}><span data-bar-person>{who.name || who.role}</span>{who.hired && !who.name && pencil("Donner un prénom", () => setNaming(who.key))}</span>}
        side={who.key !== 0 && <span data-bar-profit style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 900, fontSize: "16px", color: GREEN, whiteSpace: "nowrap" }}>+ {fmt(who.sales - who.wage)} / h</span>}
        lines={[who.key === 0 ? `Tient le bar, coûte ${who.wage} Fizz / h` : `Rapporte ${fmt(who.sales)}, coûte ${who.wage}`, who.key !== 0 && (who.hired ? `La caisse tourne ${capHours(bar)} heures` : `La caisse tournera ${capHours(bar) + HOURS_PER_STAFF} heures au lieu de ${capHours(bar)}`)]}
      />
      {!who.hired && <MoneyButton data-bar-hire={who.price} price={who.price} cash={bar.cash} label="Engager" onClick={doHire} />}
    </>
  ) : obj && (
    <>
      <BubbleHead
        name={obj.name}
        side={<Dots n={lvl} max={MAX_LEVEL} label={`Niveau ${lvl} sur ${MAX_LEVEL}`} />}
        lines={[lvl === 0 ? `Rapporte ${sales(1)} Fizz / h` : price === null ? `Rapporte ${sales(lvl)} Fizz / h` : `Rapporte ${sales(lvl)} Fizz / h, puis ${sales(lvl + 1)}`, obj.game && `${lvl === 0 ? "Fera vendre" : "Fait vendre"} ${Math.round(CROWD_BONUS * 100)} % de plus au bar`]}
      />
      {price === null ? <div style={{ textAlign: "center", fontWeight: 700, fontSize: "14px", color: GREEN }}>Niveau maximum</div> : <MoneyButton data-bar-buy={price} price={price} cash={bar.cash} label={lvl === 0 ? "Installer" : "Améliorer"} onClick={doBuy} />}
    </>
  );

  // Communs à la ville et au bar classique : l'événement à encaisser, l'événement en cours, le service (ils comptent pour tout le groupe).
  const pastPanel = past && (
          <>
            <div style={{ ...small, textAlign: "center", marginBottom: "10px" }}>
              <span style={{ color: COLORS.ink, fontWeight: 700 }}>« {past.title} »</span> a rempli ton bar
            </div>
            <button type="button" data-bar-event={eventBonus(bar, past)} onClick={doCollectEvent} style={{ width: "100%", padding: "14px", borderRadius: "10px", border: "none", background: GREEN, color: COLORS.paper, fontFamily: "'Work Sans', sans-serif", fontWeight: 700, fontSize: "16px", cursor: "pointer" }}>
              Encaisser <Fizz n={eventBonus(bar, past)} />
            </button>
          </>
  );
  const partyPanel = party && (
              <div data-bar-now style={{ ...small, textAlign: "center", marginBottom: "10px" }}>
                <span style={{ color: COLORS.ink, fontWeight: 700 }}>« {party.title} »</span>{eventFull(party) && <> : <span style={{ color: COLORS.amber, fontWeight: 700, whiteSpace: "nowrap" }}>ventes × {eventFactor(party)}</span></>}
                <br />
                {eventFull(party) ? "Tu encaisses ce gain à la fin de l'événement" : `Checke le lieu sur place : ventes × ${eventMax(party)}`}
                <span style={{ marginLeft: "8px" }}><Help about="Les événements BibaCal" size={15} /></span>
              </div>
            );
  const BarGame = barGame && BAR_GAMES[barGame].Screen;
  const servicePanel = !bar.gone && (
    <ServiceButton bar={bar} onClick={() => setServing(true)} below={playable.length > 2}>
      {playable.map((k) => {
        const { Disc, title, label } = BAR_GAMES[k];
        return (
          <button key={k} type="button" data-bar-game={k} aria-label={label} title={title} onClick={() => setBarGame(k)} style={{ position: "relative", background: "none", border: "none", padding: 0, cursor: "pointer", display: "flex", flexShrink: 0 }}>
            <Disc size={44} />
            {clientsWon(bar, k, now).length < Object.keys(CLIENTS).length && <span data-bar-game-dot style={{ position: "absolute", top: 0, right: 0, width: "11px", height: "11px", borderRadius: "50%", background: COLORS.pinkFluo, border: `2px solid ${COLORS.paper}` }} />}
          </button>
        );
      })}
    </ServiceButton>
  );

  return (
    <div style={{ padding: "8px 20px 28px", display: "flex", flexDirection: "column", flex: 1 }}>
      <PageHeader onBack={onBack} />
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", margin: "0 0 12px" }}>
        <div style={{ minWidth: 0 }}>
          <h1 style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "26px", lineHeight: 1.1, margin: 0, display: "flex", alignItems: "center", gap: "2px" }}>
            <span>{gameName || <BarLifeName />}</span>
            <button type="button" aria-label="Règles" title="Règles" onClick={() => setRules(true)} style={{ background: "none", border: "none", padding: "6px", margin: "-6px 0", cursor: "pointer", display: "flex" }}>
              <NavIcon name="help-circle" size={20} color={COLORS.inkSoft} />
            </button>
          </h1>
          <div style={{ ...small, marginTop: "2px", display: "flex", alignItems: "center" }}>
            <span data-bar-title style={{ display: "flex", minWidth: 0, whiteSpace: "nowrap" }}>
              <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{inCity ? groupName(bar, firstName) : onLake ? onLake.name : themed ? nameOf(themed) : barName}</span>
              {!inCity && !themed && !onLake && <span style={{ flexShrink: 0, whiteSpace: "pre" }}>, niveau {barLevel(bar)}</span>}
            </span>
            {pencil(inCity ? (bar.city.big ? "Changer le nom du groupe" : "Changer le nom de ta société") : "Changer le nom du bar", () => setNaming(inCity ? "group" : onLake ? "lake" : themed ? `city:${themed.id}` : "bar"))}
          </div>
        </div>
        <div style={{ position: "relative", textAlign: "right", flexShrink: 0 }}>
          <button type="button" data-bar-cash={Math.floor(onLake ? onLake.cash : bar.cash)} aria-label={onLake ? "La caisse commune" : "Mes Fizz"} disabled={!!onLake} onClick={() => setMoney(true)} style={{ display: "block", marginLeft: "auto", background: "none", border: "none", padding: "6px 0 2px", cursor: onLake ? "default" : "pointer", fontFamily: "'Urbanist', sans-serif", fontWeight: 900, fontSize: "24px", lineHeight: 1.1, color: GREEN }}><Fizz n={onLake ? onLake.cash : bar.cash} size={20} /></button>
          <div data-bar-rate style={(playing && stadium && stadium === themed) ? { ...small, color: COLORS.pinkFluo, fontWeight: 700 } : small}>{signed(onLake ? (onLake.b ? barRate(onLake.b) : 0) : themed ? barRate(themed) + (playing && stadium === themed ? barSales(themed) * (factorOf(themed, playing) - 1) : 0) : (inCity ? allRate : ratePerHour(bar)))} Fizz / h</div>
          {gain && <div key={gain.key} aria-hidden="true" style={{ position: "absolute", right: 0, top: "-4px", fontFamily: "'Urbanist', sans-serif", fontWeight: 900, fontSize: "20px", color: gain.n < 0 ? "#FF7FB6" : COLORS.amber, animation: "barGain 1.1s ease-out both", pointerEvents: "none" }}><Fizz n={Math.abs(gain.n)} size={17} sign={gain.n < 0 ? "−" : "+"} /></div>}
        </div>
      </div>
      <PillTabs tabs={inCity ? [cityTab, ...(bar.city.big ? [{ key: "beer", label: "Bière" }] : []), ...(menu ? [{ key: "menu", label: "Carte" }] : []), ...(balance !== null ? [{ key: "visits", label: "Visites" }] : [])] : onLake ? [cityTab, { key: "lakebar", label: "Bar" }, { key: "partners", label: "Associés" }] : themed ? [cityTab, { key: "theme", label: "Bar" }] : [cityTab, { key: "plan", label: "Plan" }, { key: "bar", label: "Bar" }, ...(menu ? [{ key: "menu", label: "Carte" }] : []), ...(bar.games ? [{ key: "games", label: "Jeux" }] : []), ...Object.keys(FIZZ_ROOMS).filter((k) => hasRoom(bar, k)).map((k) => ({ key: k, label: FIZZ_ROOMS[k].name }))]} scroll tight={bar.rooms.length > 0} medium={bar.games && bar.rooms.length === 2} active={view} onChange={(v) => { if (v === "city") return goCity(); setView(v); setSelected(null); setShelf(null); }} marginBottom="0" />
      {view === "menu" ? (
        <BarMenu bar={bar} menu={menu} failed={menuFailed} shelf={shelf} onShelf={setShelf} onOpenDrink={(id) => leaveTo(() => onOpenDrink(id), id)} seen={seen} onDiscover={(category) => leaveTo(() => onDiscover(category))} />
      ) : view === "beer" && bar.city.big ? (
        <BeerTab bar={bar} now={now} barName={(id) => (id === "classic" ? barName : nameOf(cityBar(bar, id)))} onAdd={(style, look) => act(addBeerStyle(bar, style, look))} onRedraw={(id, look) => act(redrawBeer(bar, id, look))} onBrew={(id, days) => act(brewBeer(bar, id, days, clock()))} onCollect={() => doCollectCity(collectBeer(bar, clock()))} />
      ) : view === "visits" ? (
        <BarVisits />
      ) : onLake ? (
        <LakeBar view={lake.view} people={lake.people} me={me} now={now} tab={view} act={lakeAct} busy={lakeBusy} />
      ) : themed ? (
        <ThemeBar match={stadium === themed ? matchCard(false) : null} trouble={issue && issue.barId === themed.id ? troubleCard : null} key={themed.id} group={groupName(bar, firstName)} bar={bar} b={themed} now={now} pending={barPending(themed, now)} full={barFull(themed, now)} onBuy={(item, slot) => act(buyCityItem(bar, themed.id, item, slot, clock()))} onSellItem={(item) => act(sellCityItem(bar, themed.id, item, clock()))} onCollect={() => doCollectCity(collectCityBar(bar, themed.id, clock()))} onHire={(role) => act(hireCity(bar, themed.id, role, clock())) && setNaming(`crew:${role}`)} onDismiss={(role) => act(dismissCity(bar, themed.id, role, clock()))} onRename={(role) => setNaming(`crew:${role}`)} />
      ) : inCity ? (
        <>
          <div style={{ margin: "0 -20px" }}><CityScene now={now} bar={bar} barName={barName} onBeer={bar.city.big ? () => setView("beer") : null} lake={lakeSpot} selected={district} onSelect={(id) => setDistrict(district === id ? null : id)} /></div>
          <div style={{ minHeight: "122px", paddingTop: "14px" }}>
            {district === "lake" ? (
              lakeSpot ? <LakePanel view={lake.view} people={lake.people} me={me} act={lakeAct} busy={lakeBusy} onEnter={() => enter("lake")} onName={(ids) => { setInvitees(ids); setNaming("lake-new"); }} /> : <p style={{ ...small, textAlign: "center" }}>Chargement...</p>
            ) : district ? (
              <DistrictPanel key={district} bar={bar} district={district} barName={barName} now={now} pay={{ balance, company, openPaid, amounts, name: groupName(bar, firstName) }} onOpen={doOpenBar} onEnter={enter} onSell={doSellBar} onWalls={(id) => act(buyWalls(bar, id, clock()))} />
            ) : past ? (
              pastPanel
            ) : (
              <>
                {partyPanel || <div style={{ ...small, textAlign: "center", marginBottom: "10px", color: anyFull ? COLORS.pinkFluo : COLORS.inkSoft, fontWeight: anyFull ? 700 : 400 }}>{anyFull ? "Une caisse est pleine !" : "Touche un quartier"}</div>}
                <PrimaryButton onClick={() => doCollectCity(collectAll(bar, clock()))} disabled={allPending < 1} style={{ width: "100%" }}><span data-city-all={allPending}>{allPending < 1 ? "La caisse se remplit" : <>Encaisser <Fizz n={allPending} /></>}</span></PrimaryButton>
                {stadium && <div style={{ marginTop: "14px" }}>{matchCard(true)}</div>}
                {troubleCard}
                {daily && <DailyCard bar={bar} daily={daily} name={daily.barId === "classic" ? barName : nameOf(cityBar(bar, daily.barId))} onDecide={doDecide} />}
                {servicePanel}
                <Guards bar={bar} now={now} onBuy={(id) => act(buyGuard(bar, id, clock()))} />
                <TroubleLog log={bar.city.trouble.log} barName={barName} />
                <SoldBars sold={bar.city.sold} />
              </>
            )}
          </div>
        </>
      ) : (
      <>
      <SceneBubble target={(who || obj || beerOn) && inRoom ? `[data-bar-zone="${selected}"]` : null} bubble={bubble} onClose={() => setSelected(null)}>
        {view === "plan" ? (
          <BarPlanScene bar={bar} onOpenBar={() => { setSelected(null); setView("bar"); }} gamesReady={gamesReady(bar)} selected={selected} onFizzRoom={(room) => { if (hasRoom(bar, room)) { setSelected(null); setView(room); } else setSelected(selected === room ? null : room); }} onGames={() => (bar.games ? setView("games") : setSelected(selected === "games" ? null : "games"))} />
        ) : view === "terrace" ? (
          <TerraceScene {...roomProps("terrace")} />
        ) : view === "kitchen" ? (
          <KitchenScene {...roomProps("kitchen")} />
        ) : view === "games" ? (
          <GamesRoomScene onPlay={(k) => { setSelected(null); setBarGame(k); }} bar={bar} selected={selected} onSelect={(id) => setSelected(selected === id ? null : id)} names={(id) => OBJECT[id].name} available={(id) => isAvailable(bar, id)} />
        ) : (
          <BarRoomScene onDarts={() => { setSelected(null); setBarGame("darts"); }} bar={bar} now={now} party={party && eventFull(party) ? "event" : null} selected={selected} onSelect={(id) => setSelected(selected === id ? null : id)} hiring={!!upcoming && upcoming.ready} names={(id) => (OBJECT[id] ? OBJECT[id].name : staffLabel(Number(id.slice(5))))} available={(id) => isAvailable(bar, id)} />
        )}
      </SceneBubble>

      <div style={{ minHeight: "122px", paddingTop: "14px" }}>
        {selected === "games" ? (
          <>
            <div style={{ marginBottom: "12px" }}>
              <div style={{ fontWeight: 700, fontSize: "16px" }}>Salle de jeux</div>
              <div style={{ ...small, marginTop: "2px" }}>Des jeux payants, qui amènent du monde au bar</div>
            </div>
            <MoneyButton data-bar-open={GAMES_ROOM.price} price={GAMES_ROOM.price} cash={bar.cash} label="Ouvrir" onClick={doOpenGames} />
          </>
        ) : FIZZ_ROOMS[selected] ? (
          <>
            <div style={{ marginBottom: "12px" }}>
              <div style={{ fontWeight: 700, fontSize: "16px" }}>{FIZZ_ROOMS[selected].name}</div>
              <div style={{ ...small, marginTop: "2px" }}>{selected === "terrace" ? "Quatre objets et une serveuse" : "Quatre objets et un cuisinier"}</div>
            </div>
            <MoneyButton data-bar-open-room={selected} price={priceOfRoom(selected)} cash={bar.cash} label="Ouvrir" onClick={() => doOpenRoom(selected)} />
          </>
        ) : past ? (
          pastPanel
        ) : (
          <>
            {partyPanel}
            {!party && <div style={{ ...small, textAlign: "center", marginBottom: "10px", color: full ? COLORS.pinkFluo : COLORS.inkSoft, fontWeight: full ? 700 : 400 }}>
              {full ? "La caisse est pleine !" : isComplete(bar) ? "Ton bar est au maximum !" : isMaxed(bar) ? "Ouvre une nouvelle pièce depuis le Plan" : inRoom ? (freeSpots ? `Touche un « + » pour installer un ${view === "games" ? "jeu" : "objet"}` : nextUp === Infinity ? "Tout est au maximum ici" : nextUp <= bar.cash ? "Touche une flèche pour améliorer" : `Encore ${fmt(nextUp - bar.cash)} Fizz pour améliorer`) : bar.games || bar.rooms.length > 0 ? "Touche une pièce pour y entrer" : "Touche le Bar pour y entrer"}
              {inRoom && <span style={{ marginLeft: "8px" }}><Help about="Les objets et le niveau" /></span>}
            </div>}
            <BarEffects b={bar} now={now} />
            <PrimaryButton onClick={doCollect} disabled={pending < 1} style={{ width: "100%" }}><span data-bar-pending={pending}>{pending < 1 ? "La caisse se remplit" : <>Encaisser <Fizz n={pending} /></>}</span></PrimaryButton>
            {issue && issue.barId === "classic" && troubleCard}
            {servicePanel}
          </>
        )}
      </div>
      </>
      )}
      {barGame && <BarGame prizes={Object.fromEntries(Object.keys(CLIENTS).map((k) => [k, clientPrize(bar, k)]))} won={clientsWon(bar, barGame, now)} onWin={doBeat} onClose={() => setBarGame(null)} />}
      {serving && <BarService bar={bar} barName={barName} clock={clock} onFinish={doService} onClose={() => setServing(false)} />}
      {rules && <RulesSheet onClose={() => setRules(false)} lake={!!lake.view} />}
      {choosing && <ClubSheet club={clubName} clubs={clubs} now={now} onPick={pickClub} onClose={() => setChoosing(false)} />}
      {money && <MoneySheet bar={bar} firstName={firstName} balance={balance} company={company} amounts={amounts} rate={allRate} onDividend={doDividend} onRepay={doRepay} onClose={() => setMoney(false)} />}
      {cheering && <GroupCheer group={bar.city.group || firstName || "Ma société"} onDone={() => setBar((b) => ({ ...b, city: { ...b.city, cheer: true } }))} />}
      {naming !== null && !cheering && <NameSheet key={naming} note={namingCrew || ROOM_STAFF[naming] || typeof naming === "number" ? "Il ne changera plus." : null} title={naming === "lake" || naming === "lake-new" ? "Le nom de votre bar" : namingCrew ? "Son prénom" : naming === "group" ? (bar.city.big ? "Le nom de ton groupe" : "Le nom de ta société") : namingCity ? "Le nom de ton bar" : naming === "bar" ? "Le nom de ton bar" : naming === 0 ? "Le prénom de ton barman" : "Son prénom"} value={naming === "lake" ? (onLake || {}).name || "" : naming === "lake-new" ? "" : namingCrew ? themed.crew[namingCrew] || "" : naming === "group" ? bar.city.group : namingCity ? (cityBar(bar, namingCity) || {}).name || "" : naming === "bar" ? bar.name : ROOM_STAFF[naming] ? bar.crew[naming] : bar.staff[naming]} onSave={saveName} onClose={() => setNaming(null)} />}
      <style>{`
        @keyframes barGain { 0% { opacity: 0; transform: translateY(8px); } 20% { opacity: 1; } 100% { opacity: 0; transform: translateY(-26px); } }
        @media (prefers-reduced-motion: reduce) { @keyframes barGain { 0%, 90% { opacity: 1; } 100% { opacity: 0; } } }
      `}</style>
      <PageFooterNav onBack={onBack} />
    </div>
  );
}
