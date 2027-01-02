// Predict (BibaPlay), écrit de zéro le 2027-01-02 (Mehdi : l'ancien jeu « ne vaut rien », seul le titre est gardé). Trois onglets : les matchs, mes défis, le classement de la semaine.
// Personne ne mise jamais rien : un bon pronostic ou un défi gagné rapporte des Fizz offerts par l'app. Données : src/data/predict.js ; règles : docs/BIBAPLAY.md.
import { useEffect, useState } from "react";
import { COLORS } from "../constants.js";
import { EntityAvatar, PageFooterNav, PageHeader, PrimaryButton } from "./ui.jsx";
import { NavIcon } from "./icons.jsx";
import { PillTabs } from "./PillTabs.jsx";
import { Crest } from "./ClubCrest.jsx";
import { FOOTBALL_CREDIT } from "../data/football.js";
import { Fizz } from "./FizzAmount.jsx";
import { notify } from "./MessageToast.jsx";
import { GAPS, predictApi } from "../data/predict.js";
import { usePlayGameName } from "../data/playGames.js";
import { loadConversationProfiles } from "../data/messaging.js";
import { loadMyBibaxOrNull } from "../data/sharedDirectories.js";
import predictIconUrl from "../assets/brand/predict.svg";

const GREEN = COLORS.amber;
const small = { fontSize: "13px", color: COLORS.inkSoft, lineHeight: 1.4 };
const number = { fontFamily: "'Urbanist', sans-serif", fontWeight: 900 };
const note = (text) => <p data-predict-note style={{ ...small, textAlign: "center", margin: "28px 0", whiteSpace: "pre-line" }}>{text}</p>;

const hour = (d) => `${d.getHours()} h${d.getMinutes() ? ` ${String(d.getMinutes()).padStart(2, "0")}` : ""}`;
function when(at, now, long = false) {
  const d = new Date(at);
  const days = Math.round((new Date(d).setHours(12, 0, 0, 0) - new Date(now).setHours(12, 0, 0, 0)) / 86400000);
  const day = days === 0 ? (long ? "aujourd'hui" : "auj.") : days === 1 ? "demain" : days === -1 ? "hier" : d.toLocaleDateString("fr-BE", { weekday: long ? "long" : "short" });
  return long ? [day, hour(d)] : `${day} ${hour(d)}`;
}
const hand = (m) => m.sport === "handball"; // au handball, l'écart remplace le score exact
const has = (x) => x !== null && x !== undefined;
const pickText = (m, pick, guess, gap) => `${pick === 1 ? "Nul" : pick === 0 ? m.home : m.away}${guess ? `, ${guess[0]} - ${guess[1]}` : has(gap) ? `, ${GAPS[gap]}` : ""}`;
const SPORTS = [
  { key: "football", label: "Foot", lines: <><path d="M12 7.5l4.3 3.1-1.6 5h-5.4l-1.6-5z" fill="currentColor" /><path d="M12 2v5.5M21.5 9.5l-5.2 1.1M17.8 20l-3.1-4.4M6.2 20l3.1-4.4M2.5 9.5l5.2 1.1" /></> },
  { key: "handball", label: "Handball", lines: <path d="M12 2c3.5 5 3.5 15 0 20M2.3 9.5c6 3.2 13.4 3.2 19.4 0M4 18c4-4 12-4 16 0" /> },
];
// Le choix du sport, au-dessus des matchs. Montré seulement quand les deux sports ont des matchs.
const SportTabs = ({ sport, onPick }) => (
  <div style={{ display: "flex", justifyContent: "center", gap: "18px", margin: "14px 0 2px" }}>
    {SPORTS.map((s) => (
      <button key={s.key} type="button" data-predict-sport={s.key} aria-pressed={sport === s.key} onClick={() => onPick(s.key)} style={{ display: "flex", alignItems: "center", gap: "7px", background: "none", border: "none", borderBottom: `2px solid ${sport === s.key ? GREEN : "transparent"}`, padding: "5px 5px 8px", color: sport === s.key ? GREEN : COLORS.inkSoft, fontFamily: "'Work Sans', sans-serif", fontWeight: 700, fontSize: "14.5px", cursor: "pointer" }}>
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="12" cy="12" r="10" />{s.lines}</svg>
        {s.label}
      </button>
    ))}
  </div>
);
const Title = ({ children, side, open, onClick }) => (
  <button type="button" disabled={!onClick} aria-expanded={onClick ? open : undefined} onClick={onClick} style={{ display: "flex", alignItems: "center", gap: "9px", width: "100%", background: "none", border: "none", padding: "6px 0", margin: "10px 0 6px", color: COLORS.ink, fontFamily: "'Work Sans', sans-serif", fontWeight: 700, fontSize: "15.5px", textAlign: "left", cursor: onClick ? "pointer" : "default" }}>
    <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" style={{ flexShrink: 0, transform: onClick && open ? "rotate(90deg)" : "none" }}><path d="M2 0l9 6-9 6z" fill={GREEN} /></svg>
    <span style={{ flex: 1, minWidth: 0 }}>{children}</span>
    {side && <span style={{ ...small, fontWeight: 400 }}>{side}</span>}
  </button>
);
const box = { border: `2px solid ${COLORS.paperAlt}`, borderRadius: "14px", padding: "12px 14px", marginBottom: "10px" };
const Outline = ({ children, style, ...rest }) => <button type="button" {...rest} style={{ width: "100%", padding: "12px", borderRadius: "10px", border: `2px solid ${rest.disabled ? COLORS.paperAlt : GREEN}`, background: "none", color: rest.disabled ? COLORS.inkSoft : GREEN, fontFamily: "'Work Sans', sans-serif", fontWeight: 700, fontSize: "15px", cursor: rest.disabled ? "default" : "pointer", ...style }}>{children}</button>;

// Victoire, nul, défaite : trois cases, un seul toucher. Après la fin, la bonne case est remplie.
function Choices({ m, value, onPick, closed, crests = false }) {
  const right = m.status === "done" && m.score ? (m.score[0] > m.score[1] ? 0 : m.score[0] === m.score[1] ? 1 : 2) : null;
  return (
    <div style={{ display: "flex", gap: "7px" }}>
      {[m.home, "Nul", m.away].map((label, i) => {
        const on = value === i;
        const good = right === i;
        return (
          <button key={i} type="button" data-predict-choice={i} aria-pressed={on} disabled={closed} onClick={() => onPick(i)} style={{ flex: crests && i === 1 ? "0 0 58px" : "1 1 0", minWidth: 0, border: `2px solid ${on ? (right !== null && !good ? COLORS.pinkFluo : GREEN) : COLORS.paperAlt}`, background: good ? GREEN : on ? COLORS.surface : "none", color: good ? COLORS.paper : on ? (right !== null ? COLORS.ink : GREEN) : closed ? COLORS.inkSoft : COLORS.ink, borderRadius: "9px", padding: "8px 4px", fontFamily: "'Work Sans', sans-serif", fontWeight: 700, fontSize: "13px", lineHeight: 1.2, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "6px", cursor: closed ? "default" : "pointer" }}>{crests && i !== 1 && <Crest name={label} size={30} />}<span style={{ maxWidth: "100%", overflowWrap: "anywhere", fontSize: label.split(/[ -]/).some((w) => w.length > 11) ? "11.5px" : undefined }}>{label}</span></button>
        );
      })}
    </div>
  );
}
// Un match dans la liste : la date (ou le score), puis les trois cases. Toucher une case suffit ; « Score et défi » (« Écart et défi » au handball) ouvre le match.
function MatchRow({ m, now, onPick, onOpen }) {
  const closed = m.at <= now || m.status !== "planned";
  return (
    <div data-predict-match={m.id} style={{ ...box, padding: "10px 12px 12px" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", minHeight: "26px", marginBottom: "7px", ...small }}>
        {m.score ? <span style={{ ...number, fontSize: "18px", color: COLORS.ink }}>{m.score[0]} - {m.score[1]}</span> : <span style={{ color: m.at <= now ? "#FF7FB6" : COLORS.inkSoft }}>{m.at <= now ? "En cours" : when(m.at, now).replace(/^./, (c) => c.toUpperCase())}</span>}
        {m.guess && <span>Ton score : {m.guess[0]} - {m.guess[1]}</span>}
        {has(m.gap) && <span>Ton écart : {GAPS[m.gap]}</span>}
        {m.points > 0 ? <span style={{ color: GREEN, fontWeight: 700 }}>{m.points === 3 ? "Score exact !" : m.points === 2 ? (m.pick === 1 ? "Nul bien vu !" : "Bon écart !") : "Bien vu !"}</span> : m.points === 0 ? <span>Raté</span> : !closed && <button type="button" data-predict-open={m.id} onClick={onOpen} style={{ background: "none", border: "none", padding: "8px", margin: "-8px", color: GREEN, fontFamily: "'Work Sans', sans-serif", fontWeight: 700, fontSize: "13px", cursor: "pointer" }}>{m.guess || has(m.gap) ? "Ouvrir" : hand(m) ? "Écart et défi" : "Score et défi"}</button>}
      </div>
      <Choices crests m={m} value={m.pick} closed={closed} onPick={onPick} />
    </div>
  );
}

const Close = ({ title, onClick }) => (
  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", margin: "14px 0" }}>
    <span style={{ fontWeight: 700, fontSize: "16px" }}>{title}</span>
    <button type="button" aria-label="Fermer" onClick={onClick} style={{ background: "none", border: "none", padding: "8px", margin: "-8px", cursor: "pointer", display: "flex" }}><NavIcon name="x" size={20} color={COLORS.inkSoft} /></button>
  </div>
);
const Line = ({ label, children }) => <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 0", borderBottom: `1px solid ${COLORS.paperAlt}`, fontSize: "15px" }}><span>{label}</span><span style={{ ...number, fontSize: "16px", color: GREEN }}>{children}</span></div>;
// Un match ouvert : le pronostic, le score exact si on veut, puis le défi.
function MatchPage({ m, now, amounts, duels, people, busy, onSave, onChallenge, onClose }) {
  const [pick, setPick] = useState(m.pick);
  const [guess, setGuess] = useState(m.guess);
  const [gap, setGap] = useState(has(m.gap) ? m.gap : null);
  const [day, time] = when(m.at, now, true);
  const choose = (i) => {
    setPick(i);
    if (i === 1) setGap(null);
    if (guess && i !== (guess[0] > guess[1] ? 0 : guess[0] === guess[1] ? 1 : 2)) setGuess(null);
  };
  // Le score donne aussi le pronostic.
  const step = (k, d) => {
    const g = guess ? [...guess] : pick === 0 ? [1, 0] : pick === 2 ? [0, 1] : [0, 0];
    if (guess) g[k] = Math.min(20, Math.max(0, g[k] + d));
    setGuess(g);
    setPick(g[0] > g[1] ? 0 : g[0] === g[1] ? 1 : 2);
  };
  const same = pick === m.pick && String(guess) === String(m.guess) && gap === (has(m.gap) ? m.gap : null);
  const mine = duels.filter((d) => d.match === m.id);
  const side = (name) => <div style={{ width: "116px", textAlign: "center", fontWeight: 700, fontSize: "15px", lineHeight: 1.25 }}><div style={{ display: "flex", justifyContent: "center", marginBottom: "6px" }}><Crest name={name} size={56} /></div>{name}</div>;
  const wheel = (k) => (
    <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
      {[-1, 1].map((d) => <button key={d} type="button" data-predict-step={`${k}${d}`} aria-label={`${d > 0 ? "Un but de plus" : "Un but de moins"}, ${k ? m.away : m.home}`} onClick={() => step(k, d)} style={{ order: d > 0 ? 2 : 0, background: "none", border: "none", padding: "10px 12px", color: GREEN, ...number, fontSize: "26px", lineHeight: 1, cursor: "pointer" }}>{d > 0 ? "+" : "−"}</button>)}
      <span data-predict-goals={k} style={{ order: 1, ...number, fontSize: "34px", lineHeight: 1, minWidth: "24px", textAlign: "center", color: guess ? COLORS.ink : COLORS.paperAlt }}>{guess ? guess[k] : "?"}</span>
    </div>
  );
  return (
    <div data-predict-page>
      <Close title={m.competition} onClick={onClose} />
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "10px" }}>
        {side(m.home)}
        <div style={{ textAlign: "center" }}><div style={small}>{day}</div><div style={{ ...number, fontSize: "24px" }}>{time}</div></div>
        {side(m.away)}
      </div>
      <Title>Ton pronostic</Title>
      <Choices m={m} value={pick} onPick={choose} />
      {!hand(m) && <Title side="si tu veux">Le score exact</Title>}
      {!hand(m) && <div style={{ display: "flex", alignItems: "center", justifyContent: "space-around", marginBottom: "8px" }}>{wheel(0)}<span style={small}>à</span>{wheel(1)}</div>}
      {hand(m) && pick !== 1 && <Title side="si tu veux">L'écart à la fin</Title>}
      {hand(m) && pick !== 1 && (
        <div style={{ display: "flex", gap: "7px", marginBottom: "8px" }}>
          {GAPS.map((label, i) => (
            <button key={i} type="button" data-predict-gap={i} aria-pressed={gap === i} disabled={pick === null} onClick={() => setGap(gap === i ? null : i)} style={{ flex: "1 1 0", border: `2px solid ${gap === i ? GREEN : COLORS.paperAlt}`, background: gap === i ? COLORS.surface : "none", color: gap === i ? GREEN : pick === null ? COLORS.inkSoft : COLORS.ink, borderRadius: "9px", padding: "8px 2px 7px", fontFamily: "'Work Sans', sans-serif", cursor: pick === null ? "default" : "pointer" }}><span style={{ ...number, display: "block", fontSize: "19px" }}>{label}</span><span style={{ ...small, fontSize: "12.5px" }}>buts</span></button>
          ))}
        </div>
      )}
      {(!hand(m) || pick !== 1) && <Line label="Bon résultat"><Fizz n={amounts.result} /></Line>}
      {hand(m) ? <Line label={pick === 1 ? "Nul bien vu" : "Bon écart"}><Fizz n={amounts.gap} /></Line> : <Line label="Score exact"><Fizz n={amounts.exact} /></Line>}
      <PrimaryButton disabled={busy || pick === null || same} onClick={() => onSave(pick, guess, gap)} style={{ width: "100%", marginTop: "16px" }}><span data-predict-save>{same && m.pick !== null ? "Enregistré" : "Valider"}</span></PrimaryButton>
      <Outline data-predict-duel disabled={m.pick === null || !same} onClick={onChallenge} style={{ marginTop: "10px" }}>Défier un Bibax</Outline>
      <div style={{ ...small, textAlign: "center", marginTop: "10px" }}>{m.pick === null || !same ? "Valide ton pronostic pour lancer un défi" : "Modifiable jusqu'au coup d'envoi"}</div>
      {mine.length > 0 && <div style={{ ...small, textAlign: "center", marginTop: "6px", color: COLORS.ink }}>Défi en cours avec {mine.map((d) => (people[d.other] || {}).displayName || "un Bibax").join(", ")}</div>}
    </div>
  );
}
function Challenge({ m, amounts, wins, taken, busy, onSend, onClose }) {
  const [list, setList] = useState(null);
  const [who, setWho] = useState(null);
  useEffect(() => {
    let alive = true;
    loadMyBibaxOrNull().then((rows) => alive && setList(rows === null ? "error" : rows.filter((b) => b.userId && !taken.includes(b.userId))));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const story = (id) => {
    const w = wins[id];
    return !w || w[0] + w[1] === 0 ? "Premier défi" : w[0] === w[1] ? `${w[0]} à ${w[1]}` : w[0] > w[1] ? `Tu mènes ${w[0]} à ${w[1]}` : `Mène ${w[1]} à ${w[0]}`;
  };
  return (
    <div data-predict-challenge>
      <Close title={`Un défi sur ${m.home} - ${m.away}`} onClick={onClose} />
      {list === null ? note("Chargement...") : list === "error" ? note("Connexion impossible.\nRéessaie dans un instant.") : list.length === 0 ? note("Aucun Bibax à défier sur ce match") : (
        <>
          {list.map((b) => (
            <button key={b.userId} type="button" data-predict-friend={b.userId} aria-pressed={who === b.userId} onClick={() => setWho(b.userId)} style={{ display: "flex", alignItems: "center", gap: "12px", width: "100%", boxSizing: "border-box", border: `2px solid ${who === b.userId ? GREEN : COLORS.paperAlt}`, background: who === b.userId ? COLORS.surface : "none", borderRadius: "12px", padding: "9px 12px", marginBottom: "8px", color: COLORS.ink, fontFamily: "'Work Sans', sans-serif", textAlign: "left", cursor: "pointer" }}>
              <EntityAvatar photoUrl={b.avatarUrl} size={40} />
              <span style={{ minWidth: 0 }}><span style={{ display: "block", fontWeight: 700, fontSize: "15px" }}>{b.displayName || b.name}</span><span style={small}>{story(b.userId)}</span></span>
            </button>
          ))}
          <Line label="Le gagnant reçoit"><Fizz n={amounts.duel} /></Line>
          <div style={{ display: "flex", justifyContent: "space-between", padding: "10px 0", fontSize: "15px" }}><span>Le perdant</span><b>ne perd rien</b></div>
          <PrimaryButton disabled={!who || busy} onClick={() => onSend(who)} style={{ width: "100%", marginTop: "8px" }}><span data-predict-send>Envoyer le défi</span></PrimaryButton>
        </>
      )}
    </div>
  );
}
function DuelCard({ d, now, me, them, busy, amount, onPick, onAnswer }) {
  const started = d.at <= now;
  const asked = d.state === "open" && !d.mine;
  const face = (p, name, text) => <div style={{ width: "112px", textAlign: "center" }}><div style={{ display: "flex", justifyContent: "center" }}><EntityAvatar photoUrl={p && p.avatarUrl} size={46} /></div><div style={{ fontWeight: 700, fontSize: "14.5px", marginTop: "5px", overflow: "hidden", textOverflow: "ellipsis" }}>{name}</div><div style={small}>{text}</div></div>;
  const theirs = started ? (d.otherPick === null ? "aucun pronostic" : pickText(d, d.otherPick, d.otherGuess, d.otherGap)) : d.ready ? "caché" : "pas encore joué";
  const name = (them && them.displayName) || "Un Bibax";
  return (
    <div data-predict-duel-card={d.state} style={{ ...box, borderColor: asked ? COLORS.pinkFluo : d.result === "win" ? GREEN : COLORS.paperAlt }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "9px", fontWeight: 700, fontSize: "14.5px", marginBottom: "12px", textAlign: "center" }}>
        <Crest name={d.home} size={24} /><span>{d.home} {d.score ? `${d.score[0]} - ${d.score[1]}` : "-"} {d.away}</span><Crest name={d.away} size={24} />
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        {face(me, "Toi", d.pick === null ? "pas encore joué" : pickText(d, d.pick, d.guess, d.gap))}
        <span style={{ ...number, fontSize: "20px", color: COLORS.pinkFluo }}>VS</span>
        {face(them, name, theirs)}
      </div>
      {asked ? (
        <div style={{ marginTop: "12px" }}>
          <div style={{ ...small, textAlign: "center", marginBottom: "10px" }}>{d.pick === null ? "Donne ton pronostic pour accepter" : "Le gagnant reçoit des Fizz, le perdant ne perd rien"}</div>
          <PrimaryButton disabled={busy} onClick={() => (d.pick === null ? onPick() : onAnswer(true))} style={{ width: "100%" }}><span data-predict-accept>{d.pick === null ? "Donner mon pronostic" : "Accepter"}</span></PrimaryButton>
          <button type="button" data-predict-refuse disabled={busy} onClick={() => onAnswer(false)} style={{ display: "block", margin: "6px auto -4px", background: "none", border: "none", padding: "8px 14px", color: COLORS.inkSoft, fontFamily: "'Work Sans', sans-serif", fontWeight: 600, fontSize: "14px", cursor: "pointer" }}>Refuser</button>
        </div>
      ) : d.result === "win" ? (
        <div style={{ textAlign: "center", marginTop: "12px", fontWeight: 700, fontSize: "16px" }}>Tu gagnes le défi !<div style={{ ...number, fontSize: "22px", color: GREEN, marginTop: "4px" }}><Fizz n={amount} size={20} sign="+" /></div></div>
      ) : (
        <div style={{ ...small, textAlign: "center", marginTop: "12px" }}>{d.result === "lose" ? `${name} gagne le défi` : d.result === "draw" ? "Égalité" : d.state === "declined" ? `${name} a refusé` : d.state === "open" ? `En attente de ${name}` : started ? "Match en cours" : `${when(d.at, now).replace(/^./, (c) => c.toUpperCase())}, les pronostics s'affichent au coup d'envoi`}</div>
      )}
    </div>
  );
}

export function PredictScreen({ onBack }) {
  const gameName = usePlayGameName("predict");
  const [view, setView] = useState(undefined); // undefined : chargement ; null : impossible
  const [people, setPeople] = useState({});
  const [tab, setTab] = useState("matches");
  const [page, setPage] = useState(null); // { match, duel: true si on choisit un Bibax }
  const [busy, setBusy] = useState(false);
  const [chosen, setChosen] = useState(null); // le sport choisi ; null : le premier qui a des matchs à venir
  const [shut, setShut] = useState(null); // les sections repliées ; null : le réglage de départ
  const [now, setNow] = useState(Date.now());
  const offset = view ? view.offset : 0;
  const take = (res) => {
    if (res.error) return false;
    setView({ ...res.view, offset: Math.abs(res.view.now - Date.now()) > 60000 ? res.view.now - Date.now() : 0 });
    const ids = [res.view.me, ...res.view.duels.map((d) => d.other), ...res.view.board.map((b) => b.id)];
    loadConversationProfiles([...new Set(ids)]).then((p) => setPeople((old) => ({ ...old, ...p }))).catch(() => {});
    return true;
  };
  useEffect(() => {
    const read = () => document.visibilityState === "visible" && predictApi.load().then((res) => take(res) || setView((v) => v || null));
    read();
    const t = setInterval(() => setNow(Date.now()), 20000);
    document.addEventListener("visibilitychange", read);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", read);
    };
  }, []);
  const act = async (job) => {
    setBusy(true);
    const res = await job;
    setBusy(false);
    if (take(res)) return true;
    notify(res.error);
    return false;
  };
  const time = now + offset;
  const matches = view ? view.matches : [];
  const open = page && matches.find((m) => m.id === page.match);
  const waiting = view ? view.duels.filter((d) => d.state === "open" && !d.mine && d.at > time).length : 0;
  const played = SPORTS.map((s) => s.key).filter((k) => matches.some((m) => (m.sport || "football") === k));
  const sport = played.includes(chosen) ? chosen : played.find((k) => matches.some((m) => (m.sport || "football") === k && m.status !== "done")) || played[0] || "football";
  const mineSport = matches.filter((m) => (m.sport || "football") === sport);
  const coming = mineSport.filter((m) => m.status !== "done");
  const ended = mineSport.filter((m) => m.status === "done").reverse();
  const cups = [...new Set(coming.map((m) => m.competition))];
  // Au départ : les premières compétitions ouvertes, jusqu'à une douzaine de matchs ; le reste et les résultats repliés.
  const folded = cups.filter((c, i) => i > 0 && cups.slice(0, i + 1).reduce((n, x) => n + coming.filter((m) => m.competition === x).length, 0) > 12);
  const isOpen = (c) => !(shut || folded).includes(c);
  const flip = (c) => setShut((old) => { const list = old || folded.concat(cups.length ? ["#ended"] : []); return list.includes(c) ? list.filter((x) => x !== c) : [...list, c]; });
  const endedOpen = shut ? !shut.includes("#ended") : cups.length === 0;
  const row = (m) => <MatchRow key={m.id} m={m} now={time} onOpen={() => setPage({ match: m.id })} onPick={(i) => !busy && act(predictApi.pick(m.id, i, m.guess && i === (m.guess[0] > m.guess[1] ? 0 : m.guess[0] === m.guess[1] ? 1 : 2) ? m.guess : null, i === m.pick && has(m.gap) ? m.gap : null))} />;
  const body = () => {
    if (view === undefined) return note("Chargement...");
    if (view === null) return note("Connexion impossible.\nRéessaie dans un instant.");
    if (open && page.duel) return <Challenge m={open} amounts={view.amounts} wins={view.wins} taken={view.duels.filter((d) => d.match === open.id).map((d) => d.other)} busy={busy} onClose={() => setPage({ match: open.id })} onSend={async (id) => { if (await act(predictApi.challenge(open.id, id))) { setPage(null); setTab("duels"); } }} />;
    if (open) return <MatchPage key={open.id} m={open} now={time} amounts={view.amounts} duels={view.duels} people={people} busy={busy} onClose={() => setPage(null)} onSave={(p, g, e) => act(predictApi.pick(open.id, p, g, e))} onChallenge={() => setPage({ match: open.id, duel: true })} />;
    if (tab === "duels") return view.duels.length === 0 ? note("Aucun défi pour le moment.\nOuvre un match pour défier un Bibax.") : <div style={{ paddingTop: "16px" }}>{[...view.duels].sort((a, b) => (b.state === "open" && !b.mine) - (a.state === "open" && !a.mine)).map((d) => <DuelCard key={d.id} d={d} now={time} me={people[view.me]} them={people[d.other]} busy={busy} amount={view.amounts.duel} onPick={() => setPage({ match: d.match })} onAnswer={(yes) => act(predictApi.answer(d.id, yes))} />)}</div>;
    if (tab === "board") {
      return (
        <>
          <Title side="jusqu'à lundi">Cette semaine</Title>
          {view.board.length === 0 ? note("Personne n'a encore de points cette semaine") : view.board.map((b, i) => {
            const mine = b.id === view.me;
            return (
              <div key={b.id} data-predict-rank={i + 1} style={{ display: "flex", alignItems: "center", gap: "12px", padding: "10px 12px", borderRadius: "12px", background: mine ? COLORS.surface : "none" }}>
                <span style={{ ...number, fontSize: "18px", width: "20px", color: i === 0 ? GREEN : COLORS.inkSoft }}>{i + 1}</span>
                <EntityAvatar photoUrl={(people[b.id] || {}).avatarUrl} size={34} />
                <span style={{ flex: 1, minWidth: 0 }}><span style={{ display: "block", fontWeight: 700, fontSize: "15px" }}>{mine ? "Toi" : (people[b.id] || {}).displayName || "Un Bibax"}</span><span style={small}>{b.good} bon{b.good > 1 ? "s" : ""} résultat{b.good > 1 ? "s" : ""}</span></span>
                <span style={{ ...number, fontSize: "18px" }}>{b.points} <span style={{ ...small, fontFamily: "'Work Sans', sans-serif", fontWeight: 400 }}>point{b.points > 1 ? "s" : ""}</span></span>
              </div>
            );
          })}
          <div style={{ ...small, textAlign: "center", marginTop: "16px" }}>Bon résultat : 1 point{played.includes("handball") && <><br />Bon écart ou nul au handball : 2 points</>}<br />Score exact{played.includes("handball") && " au foot"} : 3 points</div>
        </>
      );
    }
    return (
      <>
        {played.length > 1 && <SportTabs sport={sport} onPick={(s) => { setChosen(s); setShut(null); }} />}
        {matches.length === 0 && note("Aucun match dans les prochains jours")}
        {cups.map((c) => {
          const list = coming.filter((m) => m.competition === c);
          return <div key={c} data-predict-cup={c}><Title side={`${list.filter((m) => m.pick !== null).length} sur ${list.length} joué${list.length > 1 ? "s" : ""}`} open={isOpen(c)} onClick={() => flip(c)}>{c}</Title>{isOpen(c) && list.map(row)}</div>;
        })}
        {ended.length > 0 && <div data-predict-ended><Title side={String(ended.length)} open={endedOpen} onClick={() => flip("#ended")}>Résultats</Title>{endedOpen && ended.map(row)}</div>}
      </>
    );
  };
  return (
    <div style={{ padding: "8px 20px 28px", display: "flex", flexDirection: "column", flex: 1 }}>
      <PageHeader onBack={page ? () => setPage(page.duel ? { match: page.match } : null) : onBack} />
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", margin: "0 0 14px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "12px", minWidth: 0 }}>
          <span style={{ width: "46px", height: "46px", borderRadius: "50%", background: COLORS.surface, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><img src={predictIconUrl} alt="" style={{ width: "28px", height: "28px" }} /></span>
          <h1 style={{ fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "26px", lineHeight: 1.1, margin: 0 }}>{gameName !== "Predict" ? gameName : <>Pre<span style={{ color: GREEN }}>dict</span></>}</h1>
        </div>
        {view && (
          <div data-predict-won={view.won} style={{ textAlign: "right", flexShrink: 0 }}>
            <div style={{ ...number, fontSize: "20px", color: GREEN }}><Fizz n={view.won} size={17} /></div>
            <div style={small}>sur {view.amounts.week} par semaine</div>
          </div>
        )}
      </div>
      {!page && <PillTabs tabs={[{ key: "matches", label: "Matchs" }, { key: "duels", label: "Défis", badge: waiting > 0 && tab !== "duels" ? <span data-predict-dot style={{ position: "absolute", top: "-4px", right: "4px", width: "11px", height: "11px", borderRadius: "50%", background: COLORS.pinkFluo, border: `2px solid ${COLORS.paper}` }} /> : null }, { key: "board", label: "Classement" }]} active={tab} onChange={setTab} marginBottom="0" />}
      {body()}
      {view && !page && (tab === "matches" ? sport === "football" : played.includes("football")) && <div data-predict-credit style={{ fontSize: "11px", color: COLORS.inkSoft, textAlign: "center", margin: "22px 0 4px" }}>{FOOTBALL_CREDIT}</div>}
      <PageFooterNav onBack={onBack} />
    </div>
  );
}
