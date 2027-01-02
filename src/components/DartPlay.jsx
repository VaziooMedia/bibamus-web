// Dart Fever : la partie elle-même (la cible, le doigt, les scores) et l'écran de fin, communs à toutes les entrées : BibaPlay, BarLife (DartFever.jsx) et en ligne (DartOnline.jsx).
// Règles : darts.js ; dessins : dartsArt.js.
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { COLORS } from "../constants.js";
import { PrimaryButton } from "./ui.jsx";
import { NavIcon } from "./icons.jsx";
import { Fizz } from "./FizzAmount.jsx";
import { askConfirm } from "./ConfirmDialog.jsx";
import { person } from "../barServiceArt.js";
import { CLIENTS, CRICKET, GAMES, allClosed, dart, gauss, next, newMatch, replay, robot, scatter, scoreOf, sway, thrown, turnGain, turnOver, worldTarget } from "../darts.js";
import { DART_COLORS, MM, board, live, mm, px } from "../dartsArt.js";

const GREEN = COLORS.amber;
const NAVY = "#0D1B2A";
const big = { fontFamily: "'Urbanist', sans-serif", fontWeight: 900 };
const small = { fontSize: "13px", color: COLORS.inkSoft };
const quiet = { display: "block", margin: "8px auto 0", padding: "10px 14px", background: "none", border: "none", color: COLORS.inkSoft, fontFamily: "'Work Sans', sans-serif", fontSize: "14.5px", cursor: "pointer" };
const LIFT = 92; // le viseur est au-dessus du doigt, pour qu'on voie où on vise

export const DartName = () => <>Dart <span style={{ color: GREEN }}>Fever</span></>;
export const DartDisc = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 28 28" aria-hidden="true" style={{ flexShrink: 0, display: "block" }}>
    <circle cx="14" cy="14" r="13" fill={NAVY} stroke={GREEN} strokeWidth="1.600" />
    <circle cx="14" cy="14" r="7.500" fill="none" stroke={GREEN} strokeWidth="1.600" />
    <circle cx="14" cy="14" r="2.600" fill={GREEN} />
  </svg>
);
export const BibAI = () => <span>Bib<span style={{ color: GREEN }}>AI</span></span>;

// ---- Les visages ----
const ME = <g fill="none" stroke={GREEN} strokeWidth="1.800" strokeLinecap="round"><circle cx="14" cy="10.500" r="4.500" /><path d="M6 23a8 8 0 0 1 16 0" /></g>;
const NET = <g fill="none" stroke={GREEN} strokeWidth="1.800" strokeLinecap="round"><path d="M6.500 12a11 11 0 0 1 15 0M9.500 15.500a6.500 6.500 0 0 1 9 0" /><circle cx="14" cy="19.500" r="1" fill={GREEN} /></g>;
const DUO = <g fill="none" stroke={GREEN} strokeWidth="1.800" strokeLinecap="round"><circle cx="10.500" cy="11" r="3.300" /><path d="M5 21a5.500 5.500 0 0 1 11 0M17.500 8a3.300 3.300 0 0 1 0 6M19 16.500a5.500 5.500 0 0 1 4.300 4.500" /></g>;
const AI = <g fill="none" stroke={GREEN} strokeWidth="1.800" strokeLinecap="round" strokeLinejoin="round"><rect x="7" y="10" width="14" height="10" rx="3" /><path d="M14 10V7M11.500 14.500v1M16.500 14.500v1" /></g>;
const LOOKS = { tourist: 5, fan: 1, regular: 0 };
export const Face = ({ who, size = 28 }) => (
  <svg width={size} height={size} viewBox="0 0 28 28" aria-hidden="true" style={{ flexShrink: 0, borderRadius: "50%", display: "block", background: COLORS.paperAlt }}>
    {CLIENTS[who] ? <g transform="translate(14 39) scale(.58)" dangerouslySetInnerHTML={{ __html: person(who, LOOKS[who], 2) }} /> : { me: ME, duo: DUO, cpu: AI, online: NET }[who]}
  </svg>
);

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
// `online` : { view : la partie du serveur (ref), first : qui commence (0 = moi), send(n, tir) : enregistre ma n-ième fléchette, onLeave, onResign }. L'adversaire est alors un Bibax : ses fléchettes arrivent du serveur.
export function Play({ game, names, faces, level, online, onEnd, onQuit }) {
  const svg = useRef(null);
  const moving = useRef(null);
  const match = useRef(null);
  if (!match.current) match.current = online ? replay(newMatch(game, names, online.first), online.view.current.darts) : newMatch(game, names);
  const g = match.current;
  const [, redraw] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const done = useRef(onEnd);
  done.current = onEnd;

  useEffect(() => {
    const ui = { phase: turnOver(g) ? "over" : "ready", clock: 0, aim: null, speed: 0, fly: null, floats: [], mine: true, tip: "" };
    let frame = 0;
    let last = performance.now();
    let wait = 0;
    let finger = null;
    let hold = null; // { x, y, t, seed } : où est le doigt, et depuis quand
    let track = []; // les dernières positions du viseur, pour connaître sa vitesse
    let threw = 0;
    const isBot = () => (!!level || !!online) && g.turn === 1; // ce n'est pas à moi de lancer
    if (ui.phase === "ready" && isBot()) ui.phase = "think";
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
      else if (online && (ui.phase === "think" || ui.phase === "ready") && ui.clock >= wait && online.view.current.darts.length > thrown(g)) {
        const [x, y] = online.view.current.darts[thrown(g)];
        launch(...px(x / 10, y / 10));
      } else if (level && ui.phase === "think" && ui.clock >= wait) launch(...px(...robot(g, level)));
      else if (ui.phase === "over" && ui.clock >= wait && pass()) return done.current(g);
      if (online && online.view.current.ending === "resign" && !ui.fly) return done.current(g);
      if (ui.phase === "aim") {
        ui.aim = aimNow();
        track.push([...ui.aim, ui.clock]);
        if (track.length > 6) track.shift();
        const a = track[0];
        const b = track[track.length - 1];
        ui.speed = b[2] > a[2] ? Math.hypot(b[0] - a[0], b[1] - a[1]) / MM / (b[2] - a[2]) : 0;
      }
      ui.mine = !isBot() && ui.phase !== "over";
      ui.tip = online && ui.phase === "think" ? `Au tour de ${names[1]}` : ui.phase === "ready" && !isBot() && threw < 3 ? "Lâche quand le viseur est petit et jaune" : "";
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
      if (!online) return launch(x + gauss() * off, y + gauss() * off);
      // En ligne : la fléchette part au serveur tout de suite, arrondie, pour que les deux téléphones comptent la même chose.
      const [X, Y] = mm(x + gauss() * off, y + gauss() * off).map((v) => Math.max(-20000, Math.min(20000, Math.round(v * 10))));
      const test = structuredClone(g);
      dart(test, X / 10, Y / 10);
      online.send(thrown(g), { x: X, y: Y, end: turnOver(test), won: test.winner !== null });
      launch(...px(X / 10, Y / 10));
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
    if (online) return setLeaving(true);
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
                <span style={{ flex: 1, minWidth: 0, fontWeight: 700, fontSize: "13.5px", lineHeight: 1.25, whiteSpace: "nowrap" }}><span style={{ display: "block", overflow: "hidden", textOverflow: "ellipsis" }}>{p.name === "BibAI" ? <BibAI /> : p.name}</span>{alone && <span style={{ ...small, display: "block", fontWeight: 400, fontSize: "12.5px" }}>{p.darts} fléchette{p.darts > 1 ? "s" : ""}</span>}</span>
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
      {leaving && (
        <div style={{ position: "absolute", inset: 0, zIndex: 2, background: "rgba(5,12,20,0.75)", display: "flex", alignItems: "center", justifyContent: "center", padding: "20px" }}>
          <div data-dart-leave role="dialog" aria-label="Quitter" style={{ width: "260px", background: COLORS.surface, borderRadius: "16px", padding: "20px", textAlign: "center" }}>
            <p style={{ margin: "0 0 16px", fontSize: "15px" }}>La partie est gardée.<br />Tu peux la reprendre plus tard.</p>
            <PrimaryButton onClick={online.onLeave} style={{ width: "100%" }}>Quitter</PrimaryButton>
            <button type="button" onClick={() => setLeaving(false)} style={quiet}>Continuer</button>
            <button type="button" onClick={online.onResign} style={{ ...quiet, color: "#FF7FB6", marginTop: 0 }}>Abandonner</button>
          </div>
        </div>
      )}
    </div>
  );
}
const BOARD = board();

// La fin : qui gagne, mes chiffres, le record battu ou les Fizz gagnés.
// `foe.name` : un Bibax en ligne ; `won` et `gaveUp` viennent alors du serveur. `again` : le texte du bouton (rien = pas de bouton), `note` : une ligne au-dessus.
export function End({ g, foe, won = g.winner === 0, gaveUp, record, prize, again = "Rejouer", note, onAgain, onBack, backLabel }) {
  const duo = foe === "duo";
  const p = duo ? g.players[g.winner] : g.players[0];
  const client = foe && foe.client ? CLIENTS[foe.client] : null;
  const title = foe && foe.name ? (won ? `Tu as battu ${foe.name} !` : `${foe.name} gagne`) : duo ? `${p.name} gagne !` : !foe ? "Terminé !" : client ? (won ? `Tu as battu ${client.the} !` : `${client.the[0].toUpperCase()}${client.the.slice(1)} gagne`) : won ? <>Tu as battu <BibAI /> !</> : <><BibAI /> gagne</>;
  const start = GAMES[g.game].start;
  const facts = [[p.darts, "fléchettes"], start ? [Math.round((3 * (start - p.left)) / Math.max(1, p.darts)), "par tour"] : null, [p.best, g.game === "world" ? "numéros, meilleur tour" : g.game === "cricket" ? "touches, meilleur tour" : "meilleur tour"]].filter(Boolean);
  const left = gaveUp ? (won ? `${foe.name} a abandonné.` : "Tu as abandonné.") : !foe || duo || won ? "" : start ? `Il te restait ${p.left} points.` : g.game === "world" ? `Tu en étais ${worldTarget(p) === 25 ? "au centre" : `au ${worldTarget(p)}`}.` : allClosed(p) ? "Il avait plus de points." : `Il te restait ${CRICKET.filter((n) => p.marks[n] < 3).length} à fermer.`;
  return <EndPage tag="dart" won={won} face={client ? foe.client : foe && !duo && !won ? (foe.name ? "me" : "cpu") : null} {...{ title, left, record, prize, facts, note, again, onAgain, onBack, backLabel }} />;
}
// La page de fin, commune aux jeux du bar (Dart Fever, The Pool Game). `face` : le visage en haut (rien = la coupe) ; `facts` : [[nombre, texte]] ; `score` : un grand nombre sous le titre.
export function EndPage({ tag, won, face, title, score, left, record, prize, facts, note, again, onAgain, onBack, backLabel }) {
  return (
    <div {...{ [`data-${tag}-end`]: won ? "won" : "lost" }} style={{ flex: 1, display: "flex", flexDirection: "column" }}>
      <div style={{ margin: "auto 0", padding: "24px 0", textAlign: "center" }}>
        <div style={{ display: "flex", justifyContent: "center" }}>{face ? <Face who={face} size={84} /> : <span style={{ width: "76px", height: "76px", borderRadius: "50%", background: NAVY, border: `3px solid ${won ? GREEN : COLORS.inkSoft}`, display: "flex", alignItems: "center", justifyContent: "center" }}><svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke={won ? GREEN : COLORS.inkSoft} strokeWidth="1.900" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 4h10v6a5 5 0 0 1-10 0zM7 6H4q0 4.500 3.600 5M17 6h3q0 4.500-3.600 5M12 15v4M8 20h8" /></svg></span>}</div>
        <h2 style={{ ...big, fontSize: "28px", lineHeight: 1.1, margin: "14px 0 0" }}>{title}</h2>
        {score && <div {...{ [`data-${tag}-total`]: true }} style={{ ...big, fontSize: "46px", lineHeight: 1.1, color: GREEN, margin: "8px 0 0" }}>{score}</div>}
        {left && <p style={{ ...small, fontSize: "14.5px", margin: "8px 0 0" }}>{left}</p>}
        {record && <p {...{ [`data-${tag}-record`]: true }} style={{ color: GREEN, fontWeight: 700, margin: "8px 0 0" }}>Ton nouveau record</p>}
        {prize > 0 && <div {...{ [`data-${tag}-prize`]: prize }} style={{ ...big, fontSize: "32px", color: GREEN, display: "flex", justifyContent: "center", marginTop: "14px" }}><Fizz n={prize} size={28} sign="+" /></div>}
        <div style={{ display: "flex", gap: "10px", marginTop: "24px" }}>{facts.map(([n, t], i) => <div key={i} style={{ flex: 1, background: COLORS.surface, border: `2px solid ${COLORS.paperAlt}`, borderRadius: "12px", padding: "10px 6px" }}><div style={{ ...big, fontSize: "25px", lineHeight: 1.15, color: GREEN }}>{n}</div><div style={{ ...small, fontSize: "12.5px", lineHeight: 1.3 }}>{t}</div></div>)}</div>
      </div>
      {note && <p {...{ [`data-${tag}-note`]: true }} style={{ textAlign: "center", fontSize: "14.5px", margin: "0 0 12px" }}>{note}</p>}
      {again && <PrimaryButton onClick={onAgain} style={{ width: "100%" }}>{again}</PrimaryButton>}
      <button type="button" onClick={onBack} style={quiet}>{backLabel}</button>
    </div>
  );
}

// Par-dessus tout l'écran, comme le service de BarLife : la cible a besoin de place et le doigt de calme.
export const Full = ({ children }) => createPortal(
  <div data-darts-full style={{ position: "fixed", inset: 0, zIndex: 55, background: COLORS.paper, color: COLORS.ink, fontFamily: "'Work Sans', sans-serif", display: "flex", justifyContent: "center" }}>
    <div style={{ width: "100%", maxWidth: "480px", boxSizing: "border-box", height: "100%", padding: "env(safe-area-inset-top, 0px) 0 env(safe-area-inset-bottom, 0px)" }}>{children}</div>
  </div>,
  document.body
);

