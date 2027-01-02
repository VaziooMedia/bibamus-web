// The Pool Game : la partie elle-même (la table, les doigts, les messages) et l'écran de fin, communs à toutes les entrées : BibaPlay, BarLife (ThePoolGame.jsx) et en ligne (PoolOnline.jsx).
// Règles et physique : pool.js ; dessin : poolArt.js.
import { useEffect, useRef, useState } from "react";
import { COLORS } from "../constants.js";
import { PrimaryButton } from "./ui.jsx";
import { NavIcon } from "./icons.jsx";
import { askConfirm } from "./ConfirmDialog.jsx";
import { BibAI, EndPage, Face } from "./DartPlay.jsx";
import { CLIENTS } from "../darts.js";
import { CUE, SPIN, hue, painter, px, py, unpx, unpy } from "../poolArt.js";
import { DT, FOOT, H, HEAD, R, W, beforeShot, freeAt, judge, legal, newGame, newLog, pack, playShot, replay, robot, step, strike, unpack } from "../pool.js";

const GREEN = COLORS.amber;
const IVORY = "#F6F4EA";
const RED = "#E5322D";
const big = { fontFamily: "'Urbanist', sans-serif", fontWeight: 900 };
const small = { fontSize: "13px", color: COLORS.inkSoft };
const quiet = { display: "block", margin: "8px auto 0", padding: "10px 14px", background: "none", border: "none", color: COLORS.inkSoft, fontFamily: "'Work Sans', sans-serif", fontSize: "14.5px", cursor: "pointer" };
const TEAM = { solid: "les vertes", stripe: "les roses" };

export const PoolName = () => <>The Pool <span style={{ color: GREEN }}>Game</span></>;
export const PoolDisc = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 28 28" aria-hidden="true" style={{ flexShrink: 0, display: "block" }}>
    <circle cx="14" cy="14" r="13" fill="#0D1B2A" stroke={GREEN} strokeWidth="1.600" />
    <circle cx="14" cy="14" r="7.500" fill={COLORS.ink} />
    <g fill="none" stroke="#0D1B2A" strokeWidth="1.700"><circle cx="14" cy="11.900" r="1.700" /><circle cx="14" cy="15.900" r="2.200" /></g>
  </svg>
);

// Une partie neuve, ou celle du serveur rejouée coup par coup. Le dernier coup de l'adversaire est laissé de côté : on le montre en arrivant.
export function gameFrom(names, seed, first, shots) {
  const g = replay(newGame(names, seed, first), shots.slice(0, -1));
  const shown = shots.length > 0 && g.turn === 1 && g.winner === null;
  if (shots.length > 0 && !shown) replay(g, shots.slice(-1));
  return { g, played: shots.length - (shown ? 1 : 0) };
}

// Où toucher la blanche : en haut elle suit, en bas elle revient, sur un côté elle tourne dans la bande.
function SpinPad({ at, onChange, onClose }) {
  const ball = useRef(null);
  const [[x, y], setAt] = useState(at);
  const held = useRef(false);
  const set = (e) => {
    const b = ball.current.getBoundingClientRect();
    let a = (((e.clientX - b.left) / b.width) * 120 - 60) / 38;
    let c = -(((e.clientY - b.top) / b.height) * 120 - 60) / 38;
    const d = Math.hypot(a, c);
    if (d > 1) { a /= d; c /= d; }
    if (d < 0.15) a = c = 0;
    setAt([a, c]);
    onChange(a, c);
  };
  return (
    <div
      data-pool-spin
      style={{ position: "absolute", inset: 0, zIndex: 2, background: "rgba(5,12,20,.7)", display: "flex", alignItems: "center", justifyContent: "center", touchAction: "none" }}
      onPointerDown={(e) => {
        const b = ball.current.getBoundingClientRect();
        if (Math.hypot(e.clientX - b.left - b.width / 2, e.clientY - b.top - b.height / 2) > b.width * 0.52) return onClose();
        held.current = true;
        set(e);
      }}
      onPointerMove={(e) => held.current && set(e)}
      onPointerUp={() => { if (held.current) setTimeout(onClose, 250); held.current = false; }}
      onPointerCancel={() => { held.current = false; }}
    >
      <svg ref={ball} viewBox="-60 -60 120 120" role="img" aria-label="Où toucher la blanche" style={{ width: "230px", height: "230px" }}>
        <circle r="56" fill={IVORY} />
        <path d="M0-46v92M-46 0h92" stroke="#C9C6B8" strokeWidth="1" />
        <circle r="40" fill="none" stroke="#C9C6B8" />
        <circle cx={x * 38} cy={-y * 38} r="9" fill={RED} />
      </svg>
    </div>
  );
}

// `level` : celui de BibAI ou du client, null à deux et seul. Tout ce qui bouge vit hors de React ; React ne redessine que les joueurs.
// `online` : { view : la partie du serveur (ref), first : qui casse (0 = moi), send(n, coup, garde la main, gagnant), onLeave, onResign }. L'adversaire est alors un Bibax : ses coups arrivent du serveur.
export function Play({ names, faces, level, first = 0, online, onEnd, onQuit }) {
  const canvas = useRef(null);
  const words = useRef(null);
  const match = useRef(null);
  if (!match.current) match.current = online ? gameFrom(names, online.view.current.seed, online.first, online.view.current.shots) : { g: newGame(names, Math.floor(Math.random() * 2 ** 31), first), played: 0 };
  const { g } = match.current;
  const ui = useRef({ phase: "wait", clock: 0, angle: -Math.PI / 2, pull: 0, side: 0, top: 0, falls: [] }).current;
  const [, redraw] = useState(0);
  const [spin, setSpin] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const done = useRef(onEnd);
  done.current = onEnd;

  useEffect(() => {
    const art = painter(canvas.current);
    art.size();
    const other = () => (!!level || !!online) && g.turn === 1; // ce n'est pas à moi
    const solo = g.players.length === 1;
    const duo = !level && !online && !solo;
    let frame = 0;
    let last = performance.now();
    let wait = 0;
    let rest = 0;
    let log = null;
    let before = null;
    let plan = null; // le coup de l'adversaire : il vise, tire la queue, puis joue
    let hushAt = 0;
    let finger = null;
    let drag = null;
    const say = (text, sub = "", s = 1.8) => {
      const line = document.createElement("span");
      line.textContent = sub;
      Object.assign(line.style, { display: "block", font: "600 15px/1.35 'Work Sans', sans-serif", marginTop: "4px" });
      words.current.replaceChildren(text, line);
      words.current.style.opacity = 1;
      hushAt = ui.clock + s;
    };
    const hush = () => { words.current.style.opacity = 0; };
    const client = CLIENTS[faces[1]]; // « le touriste », « l'habitué »
    const called = (i) => (i === 1 && client ? client.the[0].toUpperCase() + client.the.slice(1) : g.players[i].name);
    const turnText = () => (!other() && !duo ? "À toi de jouer" : `Au tour ${g.turn === 1 && client ? `de ${client.the}`.replace("de le ", "du ") : `de ${g.players[g.turn].name}`}`);
    const ready = () => {
      plan = null;
      setSpin(false);
      if (other()) { ui.phase = online ? "wait" : "think"; wait = ui.clock + 1; return; }
      ui.phase = "aim";
      const c = g.balls[0]; // la visée part vers une bille qu'on peut jouer
      const near = g.balls.filter((b) => b.on && legal(g, b.id)).sort((a, b) => Math.hypot(a.x - c.x, a.y - c.y) - Math.hypot(b.x - c.x, b.y - c.y))[0];
      if (near) ui.angle = Math.atan2(near.y - c.y, near.x - c.x);
      if (g.breaking) ui.angle = -Math.PI / 2;
    };
    // Le coup part, dans sa version arrondie : c'est elle que calcule aussi l'autre téléphone.
    const shoot = (packed) => {
      before = beforeShot(g);
      const shot = unpack(g, packed);
      log = { ...newLog(), seen: 0 };
      ui.angle = Math.atan2(shot.dy, shot.dx);
      strike(g.balls, shot);
      match.current.played++;
      ui.phase = "roll";
      ui.pull = 0;
      rest = 0;
      hush();
    };
    const mine = (packed) => {
      if (online) {
        const test = structuredClone(g);
        playShot(test, packed);
        online.send(match.current.played, packed, test.turn === g.turn, test.winner === null ? null : test.winner === 0 ? "me" : "foe");
      }
      shoot(packed);
    };
    const settle = () => {
      const who = g.turn;
      const mineWas = !other() && !duo;
      const name = called(who);
      const res = judge(g, log, before);
      ui.side = ui.top = 0;
      art.face(0);
      redraw((n) => n + 1);
      if (g.winner !== null) {
        ui.phase = "over";
        wait = ui.clock + 1.4;
        say(g.why || "Table vidée !");
        return;
      }
      if (res.foul) say("Faute !", `${res.foul}\n${other() ? turnText() : "Place la blanche où tu veux"}`, 2.6);
      else if (res.groups) say(mineWas ? `Tu as ${TEAM[g.players[who].group]}` : `${name} a ${TEAM[g.players[who].group]}`, mineWas || duo ? "" : `Toi, ${TEAM[g.players[0].group]}`, 2.4);
      else if (res.spot) say("La noire revient sur la table");
      else if (!res.again) say(turnText(), "", 1.2);
      ready();
    };
    const loop = (at) => {
      const dt = Math.min(0.05, Math.max(0, (at - last) / 1000));
      last = at;
      ui.clock += dt;
      if (ui.phase === "roll") {
        rest += dt * 1.15;
        let busy = true;
        const was = g.balls.map((b) => [b.x, b.y, b.on]);
        while (rest >= DT && busy) { rest -= DT; busy = step(g.balls, log); }
        g.balls.forEach((b, i) => { if (was[i][2]) art.roll(i, b.x - was[i][0], b.y - was[i][1]); });
        for (; log.seen < log.potted.length; log.seen++) { const p = log.potted[log.seen]; const b = g.balls[p.id]; ui.falls.push({ id: p.id, x: px(b.x), y: py(b.y), p: p.pocket, t: ui.clock }); }
        if (!busy) settle();
      } else if ((ui.phase === "think" || ui.phase === "wait") && ui.clock >= wait && (ui.phase === "think" || online.view.current.shots.length > match.current.played)) {
        const packed = ui.phase === "think" ? pack(g, robot(g, level)) : online.view.current.shots[match.current.played];
        if (g.hand) { g.balls[0].x = packed[5] / 10; g.balls[0].y = packed[6] / 10; }
        const to = Math.atan2(packed[1], packed[0]);
        plan = { packed, to, from: to + (Math.random() < 0.5 ? -1 : 1) * 0.5, t: ui.clock };
        ui.angle = plan.from;
        ui.phase = "plan";
        hush();
      } else if (ui.phase === "plan") {
        const k = ui.clock - plan.t;
        ui.angle = k < 0.9 ? plan.from + (plan.to - plan.from) * (1 - (1 - k / 0.9) ** 3) : plan.to;
        ui.pull = k < 1 ? 0 : (Math.min(1, (k - 1) / 0.45) * plan.packed[2]) / 1000;
        if (k > 1.6) shoot(plan.packed);
      } else if (ui.phase === "over" && ui.clock >= wait) return done.current(g);
      if (online && online.view.current.ending === "resign" && ui.phase !== "roll" && ui.phase !== "plan") return done.current(g);
      if (ui.clock > hushAt) hush();
      art.draw(g, ui);
      frame = requestAnimationFrame(loop);
    };
    // ---- Les doigts : sur la table, la visée tourne autour de la blanche ; dans la colonne de droite, on tire la queue et on lâche.
    const around = (x, y) => Math.atan2(y - py(g.balls[0].y), x - px(g.balls[0].x));
    const down = (e) => {
      e.preventDefault();
      if (ui.phase !== "aim" || finger !== null) return;
      const [x, y] = art.spot(e);
      if (Math.hypot(x - SPIN.x, y - SPIN.y) < 30) return setSpin(true);
      finger = e.pointerId;
      if (x > 344) { drag = { k: "pull", y }; ui.phase = "pull"; return; }
      const c = g.balls[0];
      drag = g.hand && Math.hypot(x - px(c.x), y - py(c.y)) < 30 ? { k: "ball", x: px(c.x) - x, y: py(c.y) - y } : { k: "aim", a: ui.angle, f: around(x, y), x, y, moved: false };
    };
    const move = (e) => {
      if (e.pointerId !== finger || !drag) return;
      const [x, y] = art.spot(e);
      if (drag.k === "pull") ui.pull = Math.max(0, Math.min(1, (y - drag.y) / CUE.pull));
      else if (drag.k === "aim") {
        if (Math.hypot(x - drag.x, y - drag.y) > 5) drag.moved = true;
        if (drag.moved) ui.angle = drag.a + around(x, y) - drag.f;
      } else {
        const c = g.balls[0];
        const X = Math.round(Math.max(R, Math.min(W - R, unpx(x + drag.x))) * 10) / 10;
        const Y = Math.round(Math.max(g.hand === "kitchen" ? HEAD : R, Math.min(H - R, unpy(y + drag.y))) * 10) / 10;
        if (!freeAt(g, X, Y)) return;
        art.roll(0, X - c.x, Y - c.y);
        c.x = X;
        c.y = Y;
        if (g.hand === "kitchen") ui.angle = Math.atan2(FOOT - c.y, W / 2 - c.x);
      }
    };
    const lift = (e) => {
      if (e.pointerId !== finger) return;
      finger = null;
      const d = drag;
      drag = null;
      if (d.k === "pull") {
        const power = ui.pull;
        ui.phase = "aim";
        ui.pull = 0;
        if (e.type === "pointerup" && power > 0.03) mine(pack(g, { dx: Math.cos(ui.angle), dy: Math.sin(ui.angle), power, side: ui.side, top: ui.top }));
      } else if (d.k === "aim" && !d.moved && e.type === "pointerup") ui.angle = around(d.x, d.y); // un toucher : viser là
    };
    const away = () => { if (document.hidden && finger !== null) lift({ pointerId: finger, type: "pointercancel" }); };
    const box = canvas.current;
    const still = (e) => e.preventDefault(); // iPhone : ni défilement, ni loupe, ni menu sous un doigt qui reste
    box.addEventListener("pointerdown", down);
    box.addEventListener("touchstart", still, { passive: false });
    box.addEventListener("touchmove", still, { passive: false });
    box.addEventListener("contextmenu", still);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", lift);
    window.addEventListener("pointercancel", lift);
    window.addEventListener("resize", art.size);
    document.addEventListener("visibilitychange", away);
    ready();
    if (g.winner !== null) ui.phase = "over";
    else if (!g.breaking) { if (!other()) say(turnText(), "", 1.2); }
    else if (other()) say(`${called(1)} casse`, "", 1.4);
    else say(duo ? `${g.players[g.turn].name} casse` : "À toi la casse", "Glisse sur la table pour viser\nTire la queue à droite, puis lâche", 5);
    if (import.meta.env.DEV) window.__pool = { g, ui, art }; // pour les essais d'écran
    frame = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(frame);
      box.removeEventListener("pointerdown", down);
      box.removeEventListener("touchstart", still);
      box.removeEventListener("touchmove", still);
      box.removeEventListener("contextmenu", still);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", lift);
      window.removeEventListener("pointercancel", lift);
      window.removeEventListener("resize", art.size);
      document.removeEventListener("visibilitychange", away);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // une partie = un montage

  const quit = async () => {
    if (online) return setLeaving(true);
    if (g.players.every((p) => p.shots === 0) || (await askConfirm({ title: "Quitter la partie ?", message: "Elle ne sera pas gardée.", confirmLabel: "Quitter" }))) onQuit();
  };
  const alone = g.players.length === 1;
  const ballsOf = (p) => {
    const ids = alone ? [1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 12, 13, 14, 15] : p.group === "solid" ? [1, 2, 3, 4, 5, 6, 7] : p.group ? [9, 10, 11, 12, 13, 14, 15] : [];
    const left = ids.filter((id) => g.balls[id].on);
    return left.length || (!alone && !p.group) ? left : [8];
  };
  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", position: "relative", userSelect: "none", WebkitUserSelect: "none", WebkitTouchCallout: "none" }}>
      <div style={{ padding: "8px 16px 0" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "8px" }}>
          <PoolDisc size={32} />
          <h1 style={{ ...big, fontWeight: 800, fontSize: "23px", lineHeight: 1.1, margin: 0, flex: 1 }}><PoolName /></h1>
          <button type="button" aria-label="Quitter la partie" onClick={quit} style={{ background: "none", border: "none", padding: "8px", margin: "-4px -8px -4px 0", cursor: "pointer", display: "flex" }}><NavIcon name="x" size={22} color={COLORS.inkSoft} /></button>
        </div>
        <div style={{ display: "flex", gap: "10px" }}>
          {g.players.map((p, i) => (
            <div key={i} data-pool-player={i} style={{ flex: 1, minWidth: 0, boxSizing: "border-box", display: "flex", alignItems: "center", gap: "8px", padding: "6px 10px", background: COLORS.surface, border: `2px solid ${i === g.turn ? GREEN : COLORS.paperAlt}`, borderRadius: "12px" }}>
              <Face who={faces[i]} size={26} />
              <span style={{ flex: 1, minWidth: 0, fontWeight: 700, fontSize: "13.5px", lineHeight: 1.25, whiteSpace: "nowrap" }}>
                <span style={{ display: "block", overflow: "hidden", textOverflow: "ellipsis" }}>{p.name === "BibAI" ? <BibAI /> : p.name}</span>
                {!alone && !p.group ? <span style={{ ...small, display: "block", fontWeight: 400, fontSize: "12px", lineHeight: "15px" }}>Table ouverte</span> : (
                  <span style={{ display: "flex", alignItems: "center", gap: "2px", height: "15px" }}>{ballsOf(p).map((id) => <span key={id} data-pool-left={id} style={{ width: "10px", height: "10px", borderRadius: "50%", background: hue(id), boxShadow: id === 8 ? "0 0 0 1.5px #F2C94C" : "none" }} />)}</span>
                )}
              </span>
              {alone && <span data-pool-shots style={{ ...big, fontSize: "25px", lineHeight: 1.1, color: GREEN }}>{p.shots}</span>}
            </div>
          ))}
        </div>
      </div>
      <div style={{ position: "relative", flex: 1, minHeight: 0, marginTop: "4px" }}>
        <canvas ref={canvas} data-pool-table role="img" aria-label="La table de billard" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", touchAction: "none", cursor: "pointer" }} />
        <div ref={words} data-pool-say role="status" style={{ ...big, position: "absolute", left: 0, right: 0, top: "36%", paddingRight: "42px", textAlign: "center", pointerEvents: "none", fontSize: "25px", lineHeight: 1.2, whiteSpace: "pre-line", textShadow: `0 0 6px ${COLORS.paper}, 0 0 6px ${COLORS.paper}, 0 2px 10px ${COLORS.paper}`, opacity: 0, transition: "opacity .25s" }} />
        {spin && <SpinPad at={[ui.side, ui.top]} onChange={(x, y) => { ui.side = x; ui.top = y; }} onClose={() => setSpin(false)} />}
      </div>
      {leaving && (
        <div style={{ position: "absolute", inset: 0, zIndex: 3, background: "rgba(5,12,20,0.75)", display: "flex", alignItems: "center", justifyContent: "center", padding: "20px" }}>
          <div data-pool-leave role="dialog" aria-label="Quitter" style={{ width: "260px", background: COLORS.surface, borderRadius: "16px", padding: "20px", textAlign: "center" }}>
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

// La fin. `foe` : null (seul), "duo", { level } pour BibAI, { client } ou { name } pour un Bibax ; `won` et `gaveUp` viennent alors du serveur.
export function End({ g, foe, won = g.winner === 0, gaveUp, again = "Rejouer", ...rest }) {
  const duo = foe === "duo";
  const p = duo ? g.players[g.winner] : g.players[0];
  const client = foe && foe.client ? CLIENTS[foe.client] : null;
  const title = !foe ? (won ? "Table vidée !" : "Perdu !") : foe.name ? (won ? `Tu as battu ${foe.name} !` : `${foe.name} gagne`) : duo ? `${p.name} gagne !` : client ? (won ? `Tu as battu ${client.the} !` : `${client.the[0].toUpperCase()}${client.the.slice(1)} gagne`) : won ? <>Tu as battu <BibAI /> !</> : <><BibAI /> gagne</>;
  const left = gaveUp ? (won ? `${foe.name} a abandonné.` : "Tu as abandonné.") : g.why ? `${g.why}.` : "";
  const facts = [[p.shots, p.shots > 1 ? "coups" : "coup"], [p.potted, p.potted > 1 ? "billes rentrées" : "bille rentrée"], [p.best, "d'affilée"]];
  return <EndPage tag="pool" face={client ? foe.client : foe && !duo && !won ? (foe.name ? "me" : "cpu") : null} {...{ won: won || duo, title, left, facts, again, ...rest }} />;
}
