// Dart Fever : les écrans (Mehdi, 2027-01-02). Règles : darts.js ; dessins : dartsArt.js.
// Un seul jeu, deux entrées. Depuis BibaPlay (`DartFeverScreen`) : BibAI, seul ou à deux. Depuis les fléchettes de mon bar (`DartFeverBar`) : trois clients, et les battre rapporte une fois par jour.
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { COLORS } from "../constants.js";
import { PageFooterNav, PageHeader, PrimaryButton, SectionTitle } from "./ui.jsx";
import { PillTabs } from "./PillTabs.jsx";
import { NavIcon } from "./icons.jsx";
import { Fizz } from "./FizzAmount.jsx";
import { HelpButton, RulesBook } from "./RulesBook.jsx";
import { askConfirm } from "./ConfirmDialog.jsx";
import { usePlayGames } from "../data/playGames.js";
import { person } from "../barServiceArt.js";
import { CLIENTS, CRICKET, GAMES, allClosed, dart, gauss, next, newMatch, robot, scatter, scoreOf, sway, turnGain, turnOver, worldTarget } from "../darts.js";
import { DART_COLORS, MM, board, live, mm, px } from "../dartsArt.js";

const GREEN = COLORS.amber;
const NAVY = "#0D1B2A";
const big = { fontFamily: "'Urbanist', sans-serif", fontWeight: 900 };
const small = { fontSize: "13px", color: COLORS.inkSoft };
const BIBAI = { easy: "Facile", medium: "Moyen", hard: "Difficile" };
const LIFT = 92; // le viseur est au-dessus du doigt, pour qu'on voie où on vise

export const DartName = () => <>Dart <span style={{ color: GREEN }}>Fever</span></>;
export const DartDisc = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 28 28" aria-hidden="true" style={{ flexShrink: 0, display: "block" }}>
    <circle cx="14" cy="14" r="13" fill={NAVY} stroke={GREEN} strokeWidth="1.600" />
    <circle cx="14" cy="14" r="7.500" fill="none" stroke={GREEN} strokeWidth="1.600" />
    <circle cx="14" cy="14" r="2.600" fill={GREEN} />
  </svg>
);
const BibAI = () => <span>Bib<span style={{ color: GREEN }}>AI</span></span>;

// ---- Ce qui est gardé sur l'appareil : les derniers choix et mes records (le moins de fléchettes, par jeu). ----
const KEY = "bibamus.darts.v1";
function loadSave() {
  const s = { game: "g301", mode: "cpu", level: "easy", client: "tourist", best: {} };
  try {
    const d = JSON.parse(localStorage.getItem(KEY)) || {};
    if (GAMES[d.game]) s.game = d.game;
    if (["cpu", "solo", "duo"].includes(d.mode)) s.mode = d.mode;
    if (BIBAI[d.level]) s.level = d.level;
    if (CLIENTS[d.client]) s.client = d.client;
    Object.keys(GAMES).forEach((k) => { if (d.best && Number.isInteger(d.best[k]) && d.best[k] > 0) s.best[k] = d.best[k]; });
  } catch {
    // stockage indisponible : les choix de départ
  }
  return s;
}
const keepSave = (s) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* sans importance */ } };

// ---- Les règles ----
const RULES = [
  ["Lancer", [
    ["Le geste", [
      "Pose le doigt sur l'écran : un viseur apparaît au-dessus.",
      "Ta main tremble, et elle fatigue après deux secondes.",
      "Lâche quand le viseur est petit et coloré : ta main est calme.",
      "S'il bouge vite au moment où tu lâches, ta fléchette s'écarte.",
      "Tu lances trois fléchettes par tour.",
    ]],
  ]],
  ["Les jeux", [
    ["301", ["Tu pars de 301 points et chaque fléchette en retire.", "Il faut arriver **exactement** à zéro.", "Si tu dépasses, ton tour est annulé.", "Le petit anneau compte triple, celui du bord compte double."]],
    ["501", ["Comme le 301, mais en partant de 501 points."]],
    ["Cricket", [
      "Seuls comptent les numéros de 15 à 20 et le centre.",
      "Touche un numéro trois fois pour le **fermer** : un double compte pour deux, un triple pour trois.",
      "Un numéro que tu as fermé te rapporte ses points, tant que ton adversaire ne l'a pas fermé aussi.",
      "Pour gagner, ferme tout et aie au moins autant de points que lui.",
      "Seul, il n'y a pas de points : ferme tout avec le moins de fléchettes.",
    ]],
    ["Around the World", ["Touche les numéros dans l'ordre, de 1 à 20, puis le centre.", "Un double avance de deux numéros, un triple de trois."]],
  ]],
];

// ---- Les visages ----
const ME = <g fill="none" stroke={GREEN} strokeWidth="1.800" strokeLinecap="round"><circle cx="14" cy="10.500" r="4.500" /><path d="M6 23a8 8 0 0 1 16 0" /></g>;
const DUO = <g fill="none" stroke={GREEN} strokeWidth="1.800" strokeLinecap="round"><circle cx="10.500" cy="11" r="3.300" /><path d="M5 21a5.500 5.500 0 0 1 11 0M17.500 8a3.300 3.300 0 0 1 0 6M19 16.500a5.500 5.500 0 0 1 4.300 4.500" /></g>;
const AI = <g fill="none" stroke={GREEN} strokeWidth="1.800" strokeLinecap="round" strokeLinejoin="round"><rect x="7" y="10" width="14" height="10" rx="3" /><path d="M14 10V7M11.500 14.500v1M16.500 14.500v1" /></g>;
const LOOKS = { tourist: 5, fan: 1, regular: 0 };
const Face = ({ who, size = 28 }) => (
  <svg width={size} height={size} viewBox="0 0 28 28" aria-hidden="true" style={{ flexShrink: 0, borderRadius: "50%", display: "block", background: COLORS.paperAlt }}>
    {CLIENTS[who] ? <g transform="translate(14 39) scale(.58)" dangerouslySetInnerHTML={{ __html: person(who, LOOKS[who], 2) }} /> : { me: ME, duo: DUO, cpu: AI }[who]}
  </svg>
);

// Choisir son jeu : quatre pastilles, une phrase, mon record.
function GamePick({ save, onPick }) {
  const best = save.best[save.game];
  return (
    <>
      <SectionTitle>Le jeu</SectionTitle>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px", marginBottom: "10px" }}>
        {Object.entries(GAMES).map(([k, x]) => {
          const on = save.game === k;
          return <button key={k} type="button" data-dart-game={k} aria-pressed={on} onClick={() => onPick(k)} style={{ minHeight: "42px", padding: "4px 8px", borderRadius: "999px", border: `2px solid ${on ? GREEN : COLORS.paperAlt}`, background: on ? GREEN : "none", color: on ? COLORS.paper : COLORS.ink, fontFamily: "'Work Sans', sans-serif", fontWeight: 700, fontSize: "14px", cursor: "pointer" }}>{x.name}</button>;
        })}
      </div>
      <div data-dart-about style={{ ...small, marginBottom: "22px" }}>
        {GAMES[save.game].text}<span style={{ marginLeft: "8px" }}><HelpButton about={GAMES[save.game].name} parts={() => RULES} size={15} /></span>
        {best && <div style={{ color: COLORS.ink, fontWeight: 600, marginTop: "3px" }}>Ton record : {best} fléchettes</div>}
      </div>
    </>
  );
}
const tile = (on) => ({ position: "relative", flex: 1, minWidth: 0, display: "flex", flexDirection: "column", alignItems: "center", boxSizing: "border-box", padding: "12px 4px 10px", background: COLORS.surface, border: `2px solid ${on ? GREEN : COLORS.paperAlt}`, borderRadius: "12px", color: COLORS.ink, fontFamily: "'Work Sans', sans-serif", fontWeight: 700, fontSize: "14px", lineHeight: 1.3, cursor: "pointer" });

// ---- La partie ----
// Les marques du Cricket : une, deux, puis le rond quand le numéro est fermé.
const Mark = ({ n, color }) => (
  <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true" style={{ display: "block", margin: "0 auto" }}>
    {n === 0 ? <circle cx="9" cy="9" r="1.500" fill={COLORS.paperAlt} /> : <g fill="none" stroke={color} strokeWidth="2.200" strokeLinecap="round"><path d="M5 13l8-8" />{n > 1 && <path d="M5 5l8 8" />}{n > 2 && <circle cx="9" cy="9" r="7.600" />}</g>}
  </svg>
);
const CricketTable = ({ g }) => (
  <div data-dart-marks style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", rowGap: "3px", margin: "8px 0 0", padding: "6px 4px", background: NAVY, borderRadius: "10px", textAlign: "center" }}>
    {CRICKET.map((n) => <span key={n} style={{ ...big, fontSize: "14px", lineHeight: "16px", color: g.players.every((p) => p.marks[n] >= 3) ? COLORS.paperAlt : COLORS.ink }}>{n}</span>)}
    {g.players.flatMap((p, i) => CRICKET.map((n) => <Mark key={`${i}-${n}`} n={p.marks[n]} color={DART_COLORS[i]} />))}
  </div>
);

// `foe` : null (seul), "duo", { level } pour BibAI ou { client }. Tout ce qui bouge vit hors de React, comme le service de BarLife ; React ne redessine que les scores.
function Play({ game, names, faces, level, onEnd, onQuit }) {
  const svg = useRef(null);
  const moving = useRef(null);
  const match = useRef(null);
  if (!match.current) match.current = newMatch(game, names);
  const g = match.current;
  const [, redraw] = useState(0);
  const done = useRef(onEnd);
  done.current = onEnd;

  useEffect(() => {
    const ui = { phase: "ready", clock: 0, aim: null, speed: 0, fly: null, floats: [], mine: true, tip: "" };
    let frame = 0;
    let last = performance.now();
    let wait = 0;
    let finger = null;
    let hold = null; // { x, y, t, seed } : où est le doigt, et depuis quand
    let track = []; // les dernières positions du viseur, pour connaître sa vitesse
    let threw = 0;
    const isBot = () => !!level && g.turn === 1;
    const add = (x, y, text, tone, size) => ui.floats.push({ x, y, text, tone, size, t: ui.clock });
    const aimNow = () => { const [sx, sy] = sway(ui.clock - hold.t, hold.seed); return [hold.x + sx * MM, hold.y + sy * MM]; };
    const launch = (x, y) => { ui.fly = { x, y, t: ui.clock }; ui.phase = "fly"; };
    const land = () => {
      const h = dart(g, ...mm(ui.fly.x, ui.fly.y));
      const wow = h.good && (h.m === 3 || h.score === 50);
      add(Math.max(70, Math.min(320, ui.fly.x)), Math.max(60, ui.fly.y - 18), h.name, h.score === 0 ? "bad" : wow ? "good" : "", wow ? 30 : 24);
      ui.fly = null;
      threw++;
      if (g.bust) add(195, 418, "Trop ! Ton tour est annulé", "bad", 22);
      else if (g.hits.length === 3 && g.winner === null) {
        const n = turnGain(g);
        const p = g.players[g.turn];
        add(195, 420, game === "world" ? (n ? `→ ${worldTarget(p) === 25 ? "centre" : worldTarget(p)}` : "Raté !") : game === "cricket" ? (n ? `${n} touche${n > 1 ? "s" : ""}` : "Raté !") : n >= 100 ? `${n} !` : `+ ${n}`, n ? "win" : "bad", 32);
      }
      ui.phase = turnOver(g) ? "over" : isBot() ? "think" : "ready";
      wait = ui.clock + (ui.phase === "think" ? 0.75 : g.winner !== null ? 1.2 : 1.5);
      redraw((n) => n + 1);
    };
    const pass = () => {
      if (g.winner !== null) return true;
      next(g);
      ui.phase = isBot() ? "think" : "ready";
      wait = ui.clock + 0.9;
      redraw((n) => n + 1);
      return false;
    };
    const loop = (at) => {
      ui.clock += Math.min(0.05, Math.max(0, (at - last) / 1000));
      last = at;
      if (ui.phase === "fly" && ui.clock - ui.fly.t >= 0.24) land();
      else if (ui.phase === "think" && ui.clock >= wait) launch(...px(...robot(g, level)));
      else if (ui.phase === "over" && ui.clock >= wait && pass()) return done.current(g);
      if (ui.phase === "aim") {
        ui.aim = aimNow();
        track.push([...ui.aim, ui.clock]);
        if (track.length > 6) track.shift();
        const a = track[0];
        const b = track[track.length - 1];
        ui.speed = b[2] > a[2] ? Math.hypot(b[0] - a[0], b[1] - a[1]) / MM / (b[2] - a[2]) : 0;
      }
      ui.mine = !isBot() && ui.phase !== "over";
      ui.tip = ui.phase === "ready" && !isBot() && threw < 3 ? "Lâche quand le viseur est petit et jaune" : "";
      ui.floats = ui.floats.filter((f) => ui.clock - f.t < 1.25);
      moving.current.innerHTML = live(g, ui);
      frame = requestAnimationFrame(loop);
    };
    const spot = (e) => { const q = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.current.getScreenCTM().inverse()); return [q.x, q.y - (e.pointerType === "mouse" ? 0 : LIFT)]; };
    const down = (e) => {
      e.preventDefault();
      if (ui.phase === "over" && ui.clock > wait - 1) { wait = ui.clock; return; } // un toucher passe la suite
      if (ui.phase !== "ready" || isBot() || finger !== null) return;
      finger = e.pointerId;
      const [x, y] = spot(e);
      hold = { x, y, t: ui.clock, seed: Math.random() * 6.28 };
      track = [];
      ui.aim = aimNow();
      ui.speed = 300;
      ui.phase = "aim";
    };
    const move = (e) => { if (e.pointerId === finger && ui.phase === "aim") [hold.x, hold.y] = spot(e); };
    const up = (e) => {
      if (e.pointerId !== finger) return;
      finger = null;
      if (ui.phase !== "aim") return;
      if (ui.clock - hold.t < 0.18) { ui.phase = "ready"; return; } // un toucher trop bref ne lance rien
      const [x, y] = aimNow();
      const off = scatter(ui.speed) * MM;
      launch(x + gauss() * off, y + gauss() * off);
    };
    const drop = () => { finger = null; if (ui.phase === "aim") ui.phase = "ready"; };
    const cancel = (e) => e.pointerId === finger && drop();
    const away = () => document.hidden && drop();
    const box = svg.current;
    const still = (e) => e.preventDefault(); // iPhone : ni défilement, ni loupe, ni menu sous un doigt qui reste
    box.addEventListener("pointerdown", down);
    box.addEventListener("touchstart", still, { passive: false });
    box.addEventListener("touchmove", still, { passive: false });
    box.addEventListener("contextmenu", still);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    document.addEventListener("visibilitychange", away);
    if (import.meta.env.DEV) window.__darts = { g, ui }; // pour les essais d'écran
    frame = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(frame);
      box.removeEventListener("pointerdown", down);
      box.removeEventListener("touchstart", still);
      box.removeEventListener("touchmove", still);
      box.removeEventListener("contextmenu", still);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      document.removeEventListener("visibilitychange", away);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // une partie = un montage

  const quit = async () => {
    if (g.players[0].darts === 0 || (await askConfirm({ title: "Quitter la partie ?", message: "Elle ne sera pas gardée.", confirmLabel: "Quitter" }))) onQuit();
  };
  const alone = g.players.length === 1;
  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", userSelect: "none", WebkitUserSelect: "none", WebkitTouchCallout: "none" }}>
      <div style={{ padding: "8px 16px 0", position: "relative", zIndex: 1 }}>
        <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "8px" }}>
          <DartDisc size={32} />
          <h1 style={{ ...big, fontWeight: 800, fontSize: "23px", lineHeight: 1.1, margin: 0 }}><DartName /></h1>
          <span style={{ ...small, flex: 1, textAlign: "right" }}>{GAMES[game].name}</span>
          <button type="button" aria-label="Quitter la partie" onClick={quit} style={{ background: "none", border: "none", padding: "8px", margin: "-4px -8px -4px 0", cursor: "pointer", display: "flex" }}><NavIcon name="x" size={22} color={COLORS.inkSoft} /></button>
        </div>
        <div style={{ display: "flex", gap: "10px" }}>
          {g.players.map((p, i) => {
            const on = i === g.turn;
            return (
              <div key={i} data-dart-player={i} style={{ flex: 1, minWidth: 0, boxSizing: "border-box", display: "flex", alignItems: "center", gap: "7px", padding: "6px 10px", background: COLORS.surface, border: `2px solid ${on ? GREEN : COLORS.paperAlt}`, borderRadius: "12px" }}>
                <Face who={faces[i]} size={26} />
                <span style={{ flex: 1, minWidth: 0, fontWeight: 700, fontSize: "13.5px", lineHeight: 1.25, whiteSpace: "nowrap" }}>{p.name === "BibAI" ? <BibAI /> : p.name}{alone && <span style={{ ...small, display: "block", fontWeight: 400, fontSize: "12.5px" }}>{p.darts} fléchette{p.darts > 1 ? "s" : ""}</span>}</span>
                {!(alone && game === "cricket") && <span data-dart-score style={{ ...big, fontSize: "25px", lineHeight: 1.1, color: on ? GREEN : COLORS.ink }}>{scoreOf(g, p) === 25 && game === "world" ? <span style={{ fontSize: "16px" }}>Centre</span> : scoreOf(g, p)}</span>}
              </div>
            );
          })}
        </div>
        {game === "cricket" && <CricketTable g={g} />}
      </div>
      <svg ref={svg} data-dart-scene viewBox="0 0 390 506" preserveAspectRatio="xMidYMin meet" role="img" aria-label="La cible" style={{ flex: 1, minHeight: 0, width: "100%", marginTop: "8px", display: "block", overflow: "visible", touchAction: "none", cursor: "crosshair" }}>
        <g dangerouslySetInnerHTML={{ __html: BOARD }} />
        <g ref={moving} />
      </svg>
    </div>
  );
}
const BOARD = board();

// La fin : qui gagne, mes chiffres, le record battu ou les Fizz gagnés.
function End({ g, foe, record, prize, onAgain, onBack, backLabel }) {
  const duo = foe === "duo";
  const won = g.winner === 0;
  const p = duo ? g.players[g.winner] : g.players[0];
  const client = foe && foe.client ? CLIENTS[foe.client] : null;
  const title = duo ? `${p.name} gagne !` : !foe ? "Terminé !" : client ? (won ? `Tu as battu ${client.the} !` : `${client.the[0].toUpperCase()}${client.the.slice(1)} gagne`) : won ? <>Tu as battu <BibAI /> !</> : <><BibAI /> gagne</>;
  const start = GAMES[g.game].start;
  const facts = [[p.darts, "fléchettes"], start ? [Math.round((3 * (start - p.left)) / Math.max(1, p.darts)), "par tour"] : null, [p.best, g.game === "world" ? "numéros, meilleur tour" : g.game === "cricket" ? "touches, meilleur tour" : "meilleur tour"]].filter(Boolean);
  const left = !foe || duo || won ? "" : start ? `Il te restait ${p.left} points.` : g.game === "world" ? `Tu en étais ${worldTarget(p) === 25 ? "au centre" : `au ${worldTarget(p)}`}.` : allClosed(p) ? "Il avait plus de points." : `Il te restait ${CRICKET.filter((n) => p.marks[n] < 3).length} à fermer.`;
  return (
    <div data-dart-end={won ? "won" : "lost"} style={{ flex: 1, display: "flex", flexDirection: "column" }}>
      <div style={{ margin: "auto 0", padding: "24px 0", textAlign: "center" }}>
        <div style={{ display: "flex", justifyContent: "center" }}>{client ? <Face who={foe.client} size={84} /> : foe && !duo && !won ? <Face who="cpu" size={84} /> : <span style={{ width: "76px", height: "76px", borderRadius: "50%", background: NAVY, border: `3px solid ${GREEN}`, display: "flex", alignItems: "center", justifyContent: "center" }}><svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke={GREEN} strokeWidth="1.900" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 4h10v6a5 5 0 0 1-10 0zM7 6H4q0 4.500 3.600 5M17 6h3q0 4.500-3.600 5M12 15v4M8 20h8" /></svg></span>}</div>
        <h2 style={{ ...big, fontSize: "28px", lineHeight: 1.1, margin: "14px 0 0" }}>{title}</h2>
        {left && <p style={{ ...small, fontSize: "14.5px", margin: "8px 0 0" }}>{left}</p>}
        {record && <p data-dart-record style={{ color: GREEN, fontWeight: 700, margin: "8px 0 0" }}>Ton nouveau record</p>}
        {prize > 0 && <div data-dart-prize={prize} style={{ ...big, fontSize: "32px", color: GREEN, display: "flex", justifyContent: "center", marginTop: "14px" }}><Fizz n={prize} size={28} sign="+" /></div>}
        <div style={{ display: "flex", gap: "10px", marginTop: "24px" }}>{facts.map(([n, t]) => <div key={t} style={{ flex: 1, background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "12px", padding: "10px 6px" }}><div style={{ ...big, fontSize: "25px", lineHeight: 1.15, color: GREEN }}>{n}</div><div style={{ ...small, fontSize: "12.5px", lineHeight: 1.3 }}>{t}</div></div>)}</div>
      </div>
      <PrimaryButton onClick={onAgain} style={{ width: "100%" }}>Rejouer</PrimaryButton>
      <button type="button" onClick={onBack} style={{ display: "block", margin: "8px auto 0", padding: "10px 14px", background: "none", border: "none", color: COLORS.inkSoft, fontFamily: "'Work Sans', sans-serif", fontSize: "14.5px", cursor: "pointer" }}>{backLabel}</button>
    </div>
  );
}

// Par-dessus tout l'écran, comme le service de BarLife : la cible a besoin de place et le doigt de calme.
const Full = ({ children }) => createPortal(
  <div data-darts-full style={{ position: "fixed", inset: 0, zIndex: 55, background: COLORS.paper, color: COLORS.ink, fontFamily: "'Work Sans', sans-serif", display: "flex", justifyContent: "center" }}>
    <div style={{ width: "100%", maxWidth: "480px", boxSizing: "border-box", height: "100%", padding: "env(safe-area-inset-top, 0px) 0 env(safe-area-inset-bottom, 0px)" }}>{children}</div>
  </div>,
  document.body
);

// Ce que les deux entrées partagent : les choix gardés, la partie en cours, sa fin.
// `foeOf(save)` : l'adversaire choisi ; `onWin(save, g)` : rend les Fizz gagnés (BarLife).
function useDarts(foeOf, onWin) {
  const [save, setSave] = useState(loadSave);
  const [step, setStep] = useState("menu"); // "menu", "play", "end"
  const [round, setRound] = useState(0);
  const [result, setResult] = useState(null);
  const change = (patch) => setSave((s) => { const n = { ...s, ...patch }; keepSave(n); return n; });
  const foe = foeOf(save);
  const play = () => { setRound((n) => n + 1); setStep("play"); };
  const finish = (g) => {
    const won = g.winner === 0 && foe !== "duo";
    const n = g.players[0].darts;
    const record = won && !(save.game === "cricket" && foe) && (!save.best[save.game] || n < save.best[save.game]); // au Cricket à deux, on marque aussi des points : rien à comparer
    if (record) change({ best: { ...save.best, [save.game]: n } });
    setResult({ g, foe, record, prize: won && onWin ? onWin(save, g) : 0 });
    setStep("end");
  };
  const names = foe === "duo" ? ["Joueur 1", "Joueur 2"] : foe ? ["Toi", foe.client ? CLIENTS[foe.client].name : "BibAI"] : ["Toi"];
  const faces = foe === "duo" ? ["me", "me"] : ["me", foe && (foe.client || "cpu")];
  const level = foe && foe !== "duo" ? (foe.client ? CLIENTS[foe.client].level : foe.level) : null;
  const board = step === "play" && <Full><Play key={round} game={save.game} names={names} faces={faces} level={level} onEnd={finish} onQuit={() => setStep("menu")} /></Full>;
  return { save, change, step, setStep, play, board, result };
}
const RulesMark = ({ onClick }) => (
  <button type="button" aria-label="Règles" title="Règles" onClick={onClick} style={{ background: "none", border: "none", padding: "6px", margin: "-6px 0", cursor: "pointer", display: "flex" }}>
    <NavIcon name="help-circle" size={20} color={COLORS.inkSoft} />
  </button>
);
const titleStyle = { fontFamily: "'Urbanist', sans-serif", fontWeight: 800, fontSize: "26px", lineHeight: 1.1, margin: 0, display: "flex", alignItems: "center", gap: "2px" };

// Depuis BibaPlay.
export function DartFeverScreen({ onBack }) {
  const gameName = usePlayGames().names.darts;
  const d = useDarts((s) => (s.mode === "cpu" ? { level: s.level } : s.mode === "duo" ? "duo" : null));
  const [rules, setRules] = useState(false);
  const { save, change } = d;
  return (
    <div style={{ padding: "8px 20px 28px", display: "flex", flexDirection: "column", flex: 1 }}>
      <PageHeader onBack={d.step === "end" ? () => d.setStep("menu") : onBack} />
      <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "18px" }}>
        <DartDisc size={40} />
        <h1 style={titleStyle}><span>{gameName || <DartName />}</span><RulesMark onClick={() => setRules(true)} /></h1>
      </div>
      {d.step === "end" ? <End {...d.result} onAgain={d.play} onBack={() => d.setStep("menu")} backLabel="Changer de partie" /> : (
        <>
          <GamePick save={save} onPick={(game) => change({ game })} />
          <SectionTitle>Ton adversaire</SectionTitle>
          <div style={{ display: "flex", gap: "9px", marginBottom: "14px" }}>
            {[["cpu", <BibAI key="a" />], ["solo", "Seul"], ["duo", "À deux"]].map(([k, label]) => <button key={k} type="button" data-dart-mode={k} aria-pressed={save.mode === k} onClick={() => change({ mode: k })} style={tile(save.mode === k)}><Face who={k === "solo" ? "me" : k} size={44} /><span style={{ marginTop: "8px" }}>{label}</span></button>)}
          </div>
          {save.mode === "cpu" ? <div data-dart-level={save.level}><PillTabs tabs={Object.entries(BIBAI).map(([key, label]) => ({ key, label }))} active={save.level} onChange={(level) => change({ level })} /></div> : <div style={{ ...small, minHeight: "20px", marginBottom: "14px" }}>{save.mode === "duo" ? "Chacun son tour, sur ce téléphone" : "Finis avec le moins de fléchettes"}</div>}
          <PrimaryButton onClick={d.play} style={{ width: "100%", marginTop: "6px" }}>Jouer</PrimaryButton>
        </>
      )}
      {d.board}
      {rules && <RulesBook parts={RULES} onClose={() => setRules(false)} />}
      <PageFooterNav onBack={d.step === "end" ? () => d.setStep("menu") : onBack} />
    </div>
  );
}

// Depuis les fléchettes de mon bar. `prizes` : { client : Fizz } ; `won` : les clients déjà battus aujourd'hui ; `onWin(client)` : verse le gain et le rend.
export function DartFeverBar({ prizes, won, onWin, onClose }) {
  const d = useDarts((s) => ({ client: s.client }), (s) => onWin(s.client));
  const [rules, setRules] = useState(false);
  const { save, change } = d;
  return (
    <>
      <Full>
        <div style={{ height: "100%", boxSizing: "border-box", overflowY: "auto", display: "flex", flexDirection: "column", padding: "10px 20px 18px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "18px" }}>
            <DartDisc size={40} />
            <h1 style={{ ...titleStyle, flex: 1 }}><span><DartName /></span><RulesMark onClick={() => setRules(true)} /></h1>
            <button type="button" aria-label="Fermer" onClick={onClose} style={{ background: "none", border: "none", padding: "8px", marginRight: "-8px", cursor: "pointer", display: "flex" }}><NavIcon name="x" size={22} color={COLORS.inkSoft} /></button>
          </div>
          {d.step === "end" ? <End {...d.result} onAgain={d.play} onBack={() => d.setStep("menu")} backLabel="Défier un autre client" /> : (
            <>
              <GamePick save={save} onPick={(game) => change({ game })} />
              <SectionTitle>Un client te défie</SectionTitle>
              <div style={{ display: "flex", gap: "9px" }}>
                {Object.entries(CLIENTS).map(([k, c]) => (
                  <button key={k} type="button" data-dart-client={k} aria-pressed={save.client === k} onClick={() => change({ client: k })} style={tile(save.client === k)}>
                    <Face who={k} size={58} />
                    <span style={{ marginTop: "8px" }}>{c.name}</span>
                    <span style={{ ...small, fontWeight: 400, fontSize: "12px", lineHeight: 1.3, margin: "2px 0 8px", flex: 1 }}>{c.text}</span>
                    {won.includes(k) ? <NavIcon name="check" size={20} color={GREEN} /> : <span style={{ ...big, fontSize: "15px", color: GREEN, display: "flex" }}><Fizz n={prizes[k]} size={14} sign="+" /></span>}
                  </button>
                ))}
              </div>
              <div style={{ ...small, margin: "10px 0 20px" }}>Battre un client rapporte une fois par jour</div>
              <PrimaryButton onClick={d.play} style={{ width: "100%", marginTop: "auto" }}>Jouer</PrimaryButton>
            </>
          )}
        </div>
      </Full>
      {d.board}
      {rules && createPortal(<div style={{ position: "relative", zIndex: 56, color: COLORS.ink, fontFamily: "'Work Sans', sans-serif" }}><RulesBook parts={RULES} onClose={() => setRules(false)} /></div>, document.body)}
    </>
  );
}
