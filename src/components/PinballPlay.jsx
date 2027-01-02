// The Pinball Game : la partie elle-même (la table, les doigts, les messages) et l'écran de fin, communs à toutes les entrées : BibaPlay, BarLife (ThePinballGame.jsx) et en ligne (PinballOnline.jsx).
// La bille et les points : pinball.js ; dessin : pinballArt.js.
import { useEffect, useRef, useState } from "react";
import { COLORS } from "../constants.js";
import { PrimaryButton } from "./ui.jsx";
import { NavIcon } from "./icons.jsx";
import { askConfirm } from "./ConfirmDialog.jsx";
import { EndPage, Face } from "./DartPlay.jsx";
import { CLIENTS } from "../darts.js";
import { painter, waiting } from "../pinballArt.js";
import { BALLS, STEP, launch, newGame, num, resumeGame, step } from "../pinball.js";

const GREEN = COLORS.amber;
const big = { fontFamily: "'Urbanist', sans-serif", fontWeight: 900 };
const small = { fontSize: "13px", color: COLORS.inkSoft };
const quiet = { display: "block", margin: "8px auto 0", padding: "10px 14px", background: "none", border: "none", color: COLORS.inkSoft, fontFamily: "'Work Sans', sans-serif", fontSize: "14.5px", cursor: "pointer" };

export const PinballName = () => <>The Pinball <span style={{ color: GREEN }}>Game</span></>;
export const PinballDisc = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 28 28" aria-hidden="true" style={{ flexShrink: 0, display: "block" }}>
    <circle cx="14" cy="14" r="13" fill="#0D1B2A" stroke={GREEN} strokeWidth="1.600" />
    <circle cx="14" cy="9.500" r="3" fill={COLORS.ink} />
    <path d="M6.500 15.500l6 3.500M21.500 15.500l-6 3.500" stroke={GREEN} strokeWidth="2.800" strokeLinecap="round" />
  </svg>
);
// Le nom Bibamus avec ses couleurs (Mehdi, 2027-01-02) : B blanc, I vert fluo, BA blanc, MUS vert fluo.
const NAME = [["B", COLORS.ink], ["I", GREEN], ["BA", COLORS.ink], ["MUS", GREEN]];
export const BibamusName = () => <span style={{ fontWeight: 800 }}>{NAME.map(([t, color], i) => <span key={i} style={{ color }}>{t}</span>)}</span>;

// ---- Une partie en ligne se garde sur l'appareil à chaque seconde : en revenant, on reprend la bille là où elle était. ----
const KEY = (code) => `bibamus.pinball.online.${code}`;
const readKept = (code) => { try { const g = JSON.parse(localStorage.getItem(KEY(code))); return g && Array.isArray(g.balls) && Number.isFinite(g.score) ? g : null; } catch { return null; } };
const keepGame = (code, g) => { try { localStorage.setItem(KEY(code), JSON.stringify(g)); } catch { /* sans importance */ } };
export const dropGame = (code) => { try { localStorage.removeItem(KEY(code)); } catch { /* sans importance */ } };
const played = (g) => (g.over ? BALLS : g.ball - 1); // billes déjà jouées
const sideOf = (v, mine = true) => { const s = (v.me === "host") === mine ? "host" : "guest"; return { score: v[`${s}_score`], balls: v[`${s}_balls`], done: v[`${s}_done`] }; };
export { sideOf };

// `names` : un nom (seul) ou deux (à deux : une bille chacun à tour de rôle). `target` : { score, name }, le score à battre (un client de BarLife, ou le Bibax qui a déjà joué).
// `online` : { view : la partie du serveur (ref), send(billes jouées, score, fini), onLeave, onResign }. Je joue seul mes trois billes ; l'autre joue les siennes de son côté.
// Tout ce qui bouge vit hors de React ; React ne redessine que les scores. `onEnd(parties)` : une partie par joueur.
export function Play({ names, faces, target, online, onEnd, onQuit }) {
  const canvas = useRef(null);
  const stage = useRef(null);
  const words = useRef(null);
  const match = useRef(null);
  if (!match.current) {
    let first = newGame();
    let back = false;
    if (online) {
      const v = online.view.current;
      const mine = sideOf(v);
      const kept = readKept(v.code);
      back = !!kept || mine.balls > 0;
      first = kept && played(kept) >= mine.balls ? kept : mine.balls > 0 ? resumeGame(mine.score, mine.balls) : first;
    }
    match.current = { games: names.length > 1 && !online ? [first, newGame()] : [first], turn: 0, paused: back && !waiting(first) && !first.over, beaten: !!target && first.score > target.score };
  }
  const m = match.current;
  const duo = m.games.length > 1;
  const g = m.games[m.turn];
  const [, redraw] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const [paused, setPaused] = useState(m.paused);
  const pause = (on) => { m.paused = on; setPaused(on); };
  const done = useRef(onEnd);
  done.current = onEnd;

  useEffect(() => {
    const art = painter(canvas.current);
    art.size();
    const ui = { clock: 0, pull: 0, shake: 0, floats: [], trail: [] };
    const fingers = new Map(); // un doigt : "left", "right", ou { y } quand il tire le lanceur
    const keys = new Set();
    let frame = 0;
    let last = performance.now();
    let rest = 0;
    let hushAt = 0;
    let endAt = 0;
    let keptAt = 0;
    let shown = "";
    const game = () => m.games[m.turn];
    // `text` : un texte, ou "nom" pour le nom Bibamus en couleurs.
    const say = (text, sub = "", s = 1.5) => {
      const line = document.createElement("span");
      line.textContent = sub;
      Object.assign(line.style, { display: "block", font: "600 15px/1.35 'Work Sans', sans-serif", marginTop: "4px" });
      const head = text === "nom" ? [...NAME.map(([t, color]) => Object.assign(document.createElement("span"), { textContent: t, style: `color:${color}` })), " !"] : [text];
      words.current.replaceChildren(...head, line);
      words.current.style.opacity = 1;
      hushAt = ui.clock + s;
    };
    const hush = () => { words.current.style.opacity = 0; };
    const ballText = (q) => `Bille ${q.ball}`;
    const hello = (q, hint) => say(duo ? `${names[m.turn]}, bille ${q.ball}` : ballText(q), hint ? "Tire vers le bas à droite, puis lâche" : q.ball === BALLS ? "La dernière" : "", hint ? 4 : 1.8);
    const report = (q) => {
      if (!online) return;
      keepGame(online.view.current.code, q);
      online.send(played(q), q.score, q.over);
    };
    const news = (q) => {
      for (const e of q.events.splice(0)) {
        if (e.k === "points" && e.n >= 50) ui.floats.push({ x: Math.max(30, Math.min(325, e.x)), y: e.y, text: num(e.n), t: ui.clock, size: e.n >= 1000 ? 20 : 13 });
        if (e.k === "points" && e.text === "Jackpot !") { say("Jackpot !", `+ ${num(e.n)}`); ui.shake = ui.clock + 0.3; }
        if (e.k === "word") { say("nom", "Tournée générale : une bille en plus", 2.2); ui.shake = ui.clock + 0.3; }
        if (e.k === "mult") say(`Points × ${e.n}`);
        if (e.k === "saved") say("Bille rendue !");
        if (e.k === "next" || e.k === "over") {
          report(q);
          fingers.clear();
          ui.pull = 0;
          ui.trail = [];
          if (duo && !m.games[1 - m.turn].over) m.turn = 1 - m.turn;
          if (m.games.every((x) => x.over)) endAt = ui.clock + 0.9;
          else hello(game(), false);
        }
      }
      if (target && !m.beaten && q.score > target.score) { m.beaten = true; say("Score battu !", `Tu passes devant ${target.name}`, 2); }
    };
    const loop = (at) => {
      const dt = Math.min(0.04, Math.max(0, (at - last) / 1000));
      last = at;
      ui.clock += dt;
      const q = game();
      if (!m.paused && !endAt) {
        const held = [...fingers.values()];
        q.flip[0].on = held.includes("left") || keys.has("ArrowLeft");
        q.flip[1].on = held.includes("right") || keys.has("ArrowRight");
        rest += dt;
        while (rest >= STEP) { rest -= STEP; step(q); }
        for (const b of q.balls) if (!b.held) ui.trail.push([b.x, b.y, ui.clock]);
        ui.trail = ui.trail.filter((p) => ui.clock - p[2] < 0.13);
        news(q);
        if (online && !q.over && ui.clock - keptAt > 1) { keptAt = ui.clock; keepGame(online.view.current.code, q); }
      }
      const now = m.games.map((x) => `${x.score}|${x.ball}|${x.mult}|${x.over}`).join() + m.turn;
      if (now !== shown) { shown = now; redraw((n) => n + 1); }
      if (ui.clock > hushAt) hush();
      art.draw(game(), ui);
      if (endAt && ui.clock >= endAt) return done.current(m.games);
      if (online && online.view.current.ending === "resign") return done.current(m.games);
      frame = requestAnimationFrame(loop);
    };
    // ---- Les doigts : à gauche et à droite les batteurs ; quand une bille attend, tirer vers le bas à droite arme le lanceur.
    const shoot = (power) => { ui.pull = 0; if (power > 0.08 && !m.paused && waiting(game())) { launch(game(), power); hush(); } };
    const down = (e) => {
      e.preventDefault();
      if (m.paused) { pause(false); return; }
      const b = stage.current.getBoundingClientRect();
      const right = e.clientX - b.left > b.width / 2;
      fingers.set(e.pointerId, right && waiting(game()) ? { y: e.clientY } : right ? "right" : "left");
    };
    const move = (e) => { const f = fingers.get(e.pointerId); if (f && f.y !== undefined) ui.pull = Math.max(0, Math.min(1, (e.clientY - f.y) / (150 * art.scale()))); };
    const lift = (e) => {
      const f = fingers.get(e.pointerId);
      fingers.delete(e.pointerId);
      if (f && f.y !== undefined) shoot(e.type === "pointerup" ? ui.pull : 0);
    };
    const keyDown = (e) => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight" && e.key !== " ") return;
      e.preventDefault();
      if (m.paused) return pause(false);
      if (e.key === " ") shoot(0.8);
      else keys.add(e.key);
    };
    const keyUp = (e) => keys.delete(e.key);
    const away = () => { // l'app passe derrière : la bille s'arrête et attend
      if (!document.hidden) return;
      fingers.clear();
      ui.pull = 0;
      if (online && !game().over) keepGame(online.view.current.code, game());
      if (!waiting(game()) && !endAt) pause(true);
    };
    const box = stage.current;
    const still = (e) => e.preventDefault(); // iPhone : ni défilement, ni loupe, ni menu sous un doigt qui reste
    box.addEventListener("pointerdown", down);
    box.addEventListener("touchstart", still, { passive: false });
    box.addEventListener("touchmove", still, { passive: false });
    box.addEventListener("contextmenu", still);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", lift);
    window.addEventListener("pointercancel", lift);
    window.addEventListener("keydown", keyDown);
    window.addEventListener("keyup", keyUp);
    window.addEventListener("resize", art.size);
    document.addEventListener("visibilitychange", away);
    if (g.over) { report(g); endAt = 0.01; } // finie juste avant une coupure : le score repart
    else if (waiting(g)) hello(g, true);
    if (import.meta.env.DEV) window.__pinball = { m, ui }; // pour les essais d'écran
    frame = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(frame);
      if (online && !game().over) keepGame(online.view.current.code, game());
      box.removeEventListener("pointerdown", down);
      box.removeEventListener("touchstart", still);
      box.removeEventListener("touchmove", still);
      box.removeEventListener("contextmenu", still);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", lift);
      window.removeEventListener("pointercancel", lift);
      window.removeEventListener("keydown", keyDown);
      window.removeEventListener("keyup", keyUp);
      window.removeEventListener("resize", art.size);
      document.removeEventListener("visibilitychange", away);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // une partie = un montage

  const quit = async () => {
    const was = m.paused;
    pause(true);
    if (online) return setLeaving(true);
    if (target && m.beaten) return onEnd(m.games); // le client est battu : ça compte
    if (m.games.every((x) => x.score === 0) || (await askConfirm({ title: "Quitter la partie ?", message: "Elle ne sera pas gardée.", confirmLabel: "Quitter" }))) onQuit();
    else pause(was || !waiting(m.games[m.turn]));
  };
  const Balls = ({ q, on = true }) => <span data-pinball-balls={q.over ? 0 : BALLS + 1 - q.ball} style={{ display: "flex", gap: "5px" }}>{[1, 2, 3].map((i) => <span key={i} style={{ width: on ? "12px" : "8px", height: on ? "12px" : "8px", borderRadius: "50%", background: q.over || i < q.ball ? COLORS.paperAlt : COLORS.ink }} />)}</span>;
  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", position: "relative", userSelect: "none", WebkitUserSelect: "none", WebkitTouchCallout: "none" }}>
      <div style={{ padding: "8px 16px 0" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "8px" }}>
          <PinballDisc size={32} />
          <h1 style={{ ...big, fontWeight: 800, fontSize: "23px", lineHeight: 1.1, margin: 0, flex: 1, whiteSpace: "nowrap" }}><PinballName /></h1>
          <button type="button" aria-label="Quitter la partie" onClick={quit} style={{ background: "none", border: "none", padding: "8px", margin: "-4px -8px -4px 0", cursor: "pointer", display: "flex" }}><NavIcon name="x" size={22} color={COLORS.inkSoft} /></button>
        </div>
        {duo ? (
          <div style={{ display: "flex", gap: "10px" }}>
            {m.games.map((q, i) => (
              <div key={i} data-pinball-player={i} style={{ flex: 1, minWidth: 0, boxSizing: "border-box", padding: "6px 10px", background: COLORS.surface, border: `2px solid ${i === m.turn ? GREEN : COLORS.paperAlt}`, borderRadius: "12px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "7px", fontWeight: 700, fontSize: "13.5px" }}><Face who={faces[i]} size={20} /><span style={{ flex: 1 }}>{names[i]}</span><Balls q={q} on={false} /></div>
                <div style={{ ...big, fontSize: "23px", lineHeight: 1.15, color: i === m.turn ? GREEN : COLORS.ink, fontVariantNumeric: "tabular-nums", display: "flex", alignItems: "baseline", gap: "8px" }}><span data-pinball-score>{num(q.score)}</span>{q.mult > 1 && <span style={{ fontSize: "15px", color: COLORS.pinkFluo }}>× {q.mult}</span>}</div>
              </div>
            ))}
          </div>
        ) : (
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <span data-pinball-score style={{ ...big, fontSize: "32px", lineHeight: 1, color: GREEN, fontVariantNumeric: "tabular-nums" }}>{num(g.score)}</span>
            {g.mult > 1 && <span style={{ ...big, fontSize: "20px", color: COLORS.pinkFluo }}>× {g.mult}</span>}
            <span data-pinball-target style={{ flex: 1, minWidth: 0, ...small, textAlign: "right", whiteSpace: "nowrap" }}>{target && (m.beaten ? <NavIcon name="check" size={18} color={GREEN} /> : <>À battre : <b style={{ color: COLORS.ink }}>{num(target.score)}</b></>)}</span>
            <Balls q={g} />
          </div>
        )}
      </div>
      <div ref={stage} data-pinball-stage style={{ position: "relative", flex: 1, minHeight: 0, marginTop: "4px", touchAction: "none", cursor: "pointer" }}>
        <canvas ref={canvas} role="img" aria-label="Le flipper" style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} />
        <div ref={words} data-pinball-say role="status" style={{ ...big, position: "absolute", left: 0, right: 0, top: "49%", paddingRight: "24px", textAlign: "center", pointerEvents: "none", fontSize: "25px", lineHeight: 1.2, textShadow: `0 0 6px ${COLORS.paper}, 0 0 6px ${COLORS.paper}, 0 2px 10px ${COLORS.paper}`, opacity: 0, transition: "opacity .25s" }} />
        {paused && !leaving && <div data-pinball-pause style={{ ...big, position: "absolute", inset: 0, background: "rgba(5,12,20,.6)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "22px", pointerEvents: "none" }}>Touche pour reprendre</div>}
      </div>
      {leaving && (
        <div style={{ position: "absolute", inset: 0, zIndex: 3, background: "rgba(5,12,20,0.75)", display: "flex", alignItems: "center", justifyContent: "center", padding: "20px" }}>
          <div data-pinball-leave role="dialog" aria-label="Quitter" style={{ width: "260px", background: COLORS.surface, borderRadius: "16px", padding: "20px", textAlign: "center" }}>
            <p style={{ margin: "0 0 16px", fontSize: "15px" }}>La partie est gardée.<br />Tu peux la reprendre plus tard.</p>
            <PrimaryButton onClick={online.onLeave} style={{ width: "100%" }}>Quitter</PrimaryButton>
            <button type="button" onClick={() => { setLeaving(false); pause(!waiting(g)); }} style={quiet}>Continuer</button>
            <button type="button" onClick={online.onResign} style={{ ...quiet, color: "#FF7FB6", marginTop: 0 }}>Abandonner</button>
          </div>
        </div>
      )}
    </div>
  );
}

// La fin. `games` : une partie par joueur. `foe` : null (seul), "duo", { client, target } (BarLife) ou { name, score } pour un Bibax ; `won`, `draw` et `gaveUp` viennent alors du serveur.
export function End({ games, foe, won, draw, gaveUp, record, again = "Rejouer", ...rest }) {
  const g = games[0];
  const duo = foe === "duo";
  const client = foe && foe.client ? CLIENTS[foe.client] : null;
  const best = duo ? (games[0].score === games[1].score ? -1 : games[0].score > games[1].score ? 0 : 1) : 0;
  const title = !foe ? "Terminé !" : duo ? (best < 0 ? "Égalité !" : `Joueur ${best + 1} gagne !`) : client ? (won ? `Tu as battu ${client.the} !` : `${client.the[0].toUpperCase()}${client.the.slice(1)} gagne`) : draw ? "Égalité !" : won ? `Tu as battu ${foe.name} !` : `${foe.name} gagne`;
  const left = gaveUp ? (won ? `${foe.name} a abandonné.` : "Tu as abandonné.") : client && !won ? `Il fallait dépasser ${num(foe.target)} points.` : "";
  const facts = duo ? games.map((x, i) => [num(x.score), `Joueur ${i + 1}`]) : foe && foe.name ? [[num(g.score), "Toi"], [num(foe.score), foe.name]] : [[g.words, <span key="n">fois <BibamusName /></span>], [g.jackpots, g.jackpots > 1 ? "jackpots" : "jackpot"], [`× ${g.bestMult}`, "multiplicateur"]];
  return <EndPage tag="pinball" face={client ? foe.client : foe && foe.name && !won && !draw ? "me" : null} score={!duo && !(foe && foe.name) ? num(g.score) : null} {...{ won: !foe || duo || draw || won, title, left, facts, record, again, ...rest }} />;
}
