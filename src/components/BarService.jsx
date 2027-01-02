// BarLife : l'écran du service, par-dessus le jeu (Mehdi, 2027-01-02). Règles : barService.js ; dessins : barServiceArt.js.
// Trois temps : choisir son ambiance, servir (boucle hors de React, 60 images par seconde), voir ce qu'on a gagné. Quitter en cours de route ne rapporte rien et ne compte pas.
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { COLORS } from "../constants.js";
import { thousands } from "../thousands.js";
import { PrimaryButton, SectionTitle } from "./ui.jsx";
import { NavIcon } from "./icons.jsx";
import { Fizz, FizzIcon } from "./FizzAmount.jsx";
import { Help } from "./BarLifeRules.jsx";
import { groupSales, serviceShare } from "../barLife.js";
import { LENGTH, NIGHTS, ORDER, TRAY, WHO, bin, gearOf, give, goals, hold, newGame, nightOpen, payOf, press, release, say, serve, starsOf, step } from "../barService.js";
import { BENCH, COUNTER, POSTS, SLOT, decor, live, person, seatAt, seatX } from "../barServiceArt.js";

const GOLD = "#F2C94C";
const PINK = "#FF7FB6";
const small = { fontSize: "13px", color: COLORS.inkSoft };
const big = { fontFamily: "'Urbanist', sans-serif", fontWeight: 900 };

const Star = ({ on, size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{ flexShrink: 0, display: "block" }}>
    <path d="M12 2.500l2.900 6.200 6.700.8-5 4.600 1.400 6.700-6-3.400-6 3.400 1.400-6.700-5-4.600 6.700-.8z" fill={on ? GOLD : "none"} stroke={on ? GOLD : COLORS.inkSoft} strokeWidth="1.800" strokeLinejoin="round" />
  </svg>
);
const Stars = ({ mask, size }) => <span role="img" aria-label={`${[0, 1, 2].filter((i) => (mask >> i) & 1).length} étoiles sur 3`} style={{ display: "flex", gap: "3px" }}>{[0, 1, 2].map((i) => <Star key={i} on={(mask >> i) & 1} size={size} />)}</span>;
const Goals = ({ night, mask }) => goals(night).map((o, i) => <div key={o.text} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "4px 0", fontSize: "14.5px" }}><Star on={(mask >> i) & 1} />{o.text}</div>);
const Face = ({ kind, look }) => <svg width="38" height="40" viewBox="-20 -62 40 42" aria-hidden="true" style={{ flexShrink: 0 }} dangerouslySetInnerHTML={{ __html: person(kind, look, 2) }} />;
const Close = ({ onClick }) => <button type="button" aria-label="Fermer" onClick={onClick} style={{ background: "none", border: "none", padding: "8px", marginRight: "-8px", cursor: "pointer", display: "flex" }}><NavIcon name="x" size={22} color={COLORS.inkSoft} /></button>;
const quiet = { display: "block", margin: "6px auto 0", padding: "10px 14px", background: "none", border: "none", color: COLORS.inkSoft, fontFamily: "'Work Sans', sans-serif", fontSize: "14.5px", cursor: "pointer" };

const SHARE_TEXT = { 1: "Plein tarif", 0.5: "Moitié prix", 0.25: "Un quart du prix" };
const shareText = (share) => SHARE_TEXT[share] || "Presque rien, pour le plaisir";

// Choisir son ambiance.
function Choice({ bar, now, onPlay, onClose }) {
  const s = bar.service;
  const open = NIGHTS.filter((n) => nightOpen(s, n));
  const [id, setId] = useState(() => (open.find((n) => (s.stars[n.id] || 0) !== 7) || open[open.length - 1]).id);
  const night = NIGHTS.find((n) => n.id === id);
  const share = serviceShare(bar, now);
  const people = [...Object.entries(night.who).sort((a, b) => b[1] - a[1]).map(([k]) => k), ...(night.waves ? ["fan"] : [])];
  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
      <div style={{ flex: 1, overflowY: "auto", overscrollBehavior: "contain", padding: "10px 20px 16px" }}>
        <div style={{ display: "flex", alignItems: "center", marginBottom: "14px" }}>
          <h1 style={{ ...big, fontWeight: 800, fontSize: "26px", lineHeight: 1.1, margin: 0, display: "flex", alignItems: "center", gap: "8px", flex: 1 }}>Le service <Help about="Le service" size={20} /></h1>
          <Close onClick={onClose} />
        </div>
        <SectionTitle><span style={{ flex: 1 }}>Ton ambiance</span><span data-service-stars={starsOf(s)} style={{ display: "flex", alignItems: "center", gap: "5px", ...big, fontSize: "16px" }}><Star on />{starsOf(s)}</span></SectionTitle>
        {NIGHTS.map((n) => {
          const ok = nightOpen(s, n);
          const on = n.id === id;
          return (
            <button key={n.id} type="button" data-service-night={n.id} aria-pressed={on} disabled={!ok} onClick={() => setId(n.id)} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", width: "100%", boxSizing: "border-box", minHeight: "44px", padding: "9px 14px", marginBottom: "7px", borderRadius: "12px", border: `2px solid ${on ? COLORS.amber : COLORS.paperAlt}`, background: on ? COLORS.surface : "none", color: ok ? COLORS.ink : COLORS.inkSoft, fontFamily: "'Work Sans', sans-serif", fontWeight: 700, fontSize: "15px", textAlign: "left", cursor: ok ? "pointer" : "default" }}>
              {n.name}
              {ok ? <Stars mask={s.stars[n.id] || 0} /> : <span style={{ display: "flex", alignItems: "center", gap: "5px", fontSize: "13.5px" }}><NavIcon name="lock" size={14} color={COLORS.inkSoft} /><Star on size={14} />{n.need}</span>}
            </button>
          );
        })}
        <div style={{ marginTop: "18px" }}><SectionTitle>Tes trois étoiles</SectionTitle></div>
        <Goals night={night} mask={s.stars[id] || 0} />
        <div style={{ marginTop: "18px" }}><SectionTitle>Au comptoir</SectionTitle></div>
        {[...new Set(people)].slice(0, 3).map((k, i) => (
          <div key={k} style={{ display: "flex", alignItems: "center", gap: "12px", padding: "4px 0" }}>
            <Face kind={k} look={[5, 1, 3][i]} />
            <div><div style={{ fontWeight: 700, fontSize: "14.5px" }}>{WHO[k].name}</div><div style={small}>{WHO[k].text}</div></div>
          </div>
        ))}
      </div>
      <div style={{ flexShrink: 0, padding: "10px 20px calc(16px + env(safe-area-inset-bottom, 0px))", borderTop: `1px solid ${COLORS.paperAlt}` }}>
        <div data-service-pay style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px", fontSize: "14px" }}>
          <span>{shareText(share)}</span>
          <span style={{ color: COLORS.amber, ...big, fontSize: "17px", display: "flex", alignItems: "center", gap: "5px" }}><span style={{ ...small, fontFamily: "'Work Sans', sans-serif", fontWeight: 400 }}>environ</span><Fizz n={payOf(night.par, night, groupSales(bar), share)} /></span>
        </div>
        <PrimaryButton onClick={() => onPlay(night)} style={{ width: "100%" }}>Ouvrir le bar</PrimaryButton>
      </div>
    </div>
  );
}

// Le conseil du moment, pendant le tout premier service.
function adviceFor(g) {
  if (g.served >= 3) return "";
  const c = g.seats.find((q) => q && q.phase === "wait");
  if (!c) return "";
  const need = c.wants.filter((w) => !w.done).map((w) => w.item);
  if (need.some((i) => g.tray.some((t) => t.item === i))) return "Touche la boisson ou le client.";
  if (need[0] === "beer") return g.pour.hold ? "Lâche entre les deux traits verts !" : "Garde le doigt sur « Bière ».";
  return `Touche ${{ soda: "la limonade", wine: "le vin", coffee: "le café", fries: "les frites" }[need[0]]}.`;
}

// Servir. Tout vit dans des refs : React ne redessine que la pause.
function Play({ bar, barName, night, now, first, onDone, onQuit }) {
  const svg = useRef(null);
  const back = useRef(null);
  const front = useRef(null);
  const cash = useRef(null);
  const time = useRef(null);
  const run = useRef(null);
  const tip = useRef(null);
  const game = useRef(null);
  const [paused, setPaused] = useState(false);
  const stop = useRef(false);
  stop.current = paused;
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    const g = newGame(night, gearOf(bar));
    const sales = groupSales(bar);
    const share = serviceShare(bar, now);
    const [wall, counter] = decor(bar, barName);
    const ui = { front: counter, floats: [], shake: {}, pickId: null, pickAt: 0, mateAt: -9 };
    const money = (points) => payOf(points, night, sales, share);
    let finger = null;
    let frame = 0;
    let last = performance.now();
    let shown = 0;
    back.current.innerHTML = wall;
    game.current = { lift: () => { release(g); finger = null; } };

    const news = () => {
      for (const e of g.events) {
        const add = (x, y, text, color, size) => ui.floats.push({ x, y, text, color, size, t: g.t });
        if (e.type === "paid") { const n = money(g.points); add(seatX(g, e.seat), 205, n > shown ? `+ ${thousands(n - shown)}` : "Merci !", COLORS.amber, 28); shown = n; }
        if (e.type === "lost") add(seatX(g, e.seat), 205, "Parti !", PINK);
        if (e.type === "nothing") ui.shake[e.seat] = g.t + 0.25;
        if (e.type === "ready" && e.item === "beer") add(64, 452, e.perfect ? "Parfaite !" : "Servie", e.perfect ? COLORS.amber : COLORS.ink, 21);
        if (e.type === "spill") add(64, 452, "Ça déborde !", PINK, 18);
        if (e.type === "burnt") add(346, 440, "Brûlées !", PINK, 18);
        if (e.type === "full") add(195, 372, "Plateau plein", PINK, 20);
        if (e.type === "wave") add(195, 130, "Les supporters arrivent !", GOLD, 24);
        if (e.type === "mate") ui.mateAt = g.t;
      }
      g.events = [];
    };
    const paint = () => {
      ui.floats = ui.floats.filter((f) => g.t - f.t < 1.1);
      front.current.innerHTML = live(g, ui);
      cash.current.textContent = thousands(money(g.points));
      time.current.style.width = `${Math.max(0, 100 - (100 * g.t) / LENGTH)}%`;
      run.current.textContent = g.streak > 1 ? g.streak : "";
      run.current.parentNode.style.visibility = g.streak > 1 ? "visible" : "hidden";
      const text = first ? adviceFor(g) : "";
      if (tip.current.textContent !== text) { tip.current.textContent = text; tip.current.style.display = text ? "block" : "none"; }
    };
    const loop = (at) => {
      const dt = Math.min(0.05, Math.max(0, (at - last) / 1000));
      last = at;
      if (!stop.current) {
        step(g, dt);
        news();
        if (ui.pickId && g.t - ui.pickAt > 1.8) ui.pickId = null;
        paint();
        if (g.over) return done.current(g);
      }
      frame = requestAnimationFrame(loop);
    };

    // Chaque doigt compte : on peut tirer une bière de l'un et toucher ailleurs de l'autre.
    const down = (e) => {
      if (stop.current) return;
      e.preventDefault();
      const { x, y } = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.current.getScreenCTM().inverse());
      if (x < 0 || x > 390) return;
      if (y < COUNTER + 8) {
        const i = seatAt(g, x);
        if (g.seats[i]) give(g, i);
      } else if (y < BENCH) {
        const i = Math.round((x - SLOT(0)) / 70);
        const t = i >= 0 && Math.abs(x - SLOT(i)) <= 33 ? g.tray[i] : null;
        if (!t) return;
        if (serve(g, i)) ui.pickId = null;
        else if (ui.pickId === t.id) { bin(g, i); ui.pickId = null; }
        else { ui.pickId = t.id; ui.pickAt = g.t; } // personne n'en veut : deux touchers pour jeter
      } else {
        const item = ORDER.find((k) => x >= POSTS[k][0] && x < POSTS[k][0] + POSTS[k][1]);
        if (item === "beer") { if (finger === null) { finger = e.pointerId; hold(g); } }
        else if (item) { if (g.tray.length >= TRAY && g.items.includes(item)) say(g, "full"); press(g, item); }
      }
    };
    const up = (e) => { if (e.pointerId === finger) { finger = null; release(g); } };
    const box = svg.current;
    const still = (e) => e.preventDefault(); // iPhone : ni défilement, ni loupe, ni menu sous un doigt qui reste
    const away = () => { if (document.hidden) { release(g); finger = null; setPaused(true); } };
    box.addEventListener("pointerdown", down);
    box.addEventListener("touchstart", still, { passive: false });
    box.addEventListener("touchmove", still, { passive: false });
    box.addEventListener("contextmenu", still);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    document.addEventListener("visibilitychange", away);
    if (import.meta.env.DEV) window.__service = { g, ui }; // pour les essais d'écran
    frame = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(frame);
      box.removeEventListener("pointerdown", down);
      box.removeEventListener("touchstart", still);
      box.removeEventListener("touchmove", still);
      box.removeEventListener("contextmenu", still);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      document.removeEventListener("visibilitychange", away);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // le bar est lu une fois, à l'ouverture

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", boxSizing: "border-box", paddingBottom: "env(safe-area-inset-bottom, 0px)", position: "relative", userSelect: "none", WebkitUserSelect: "none", WebkitTouchCallout: "none" }}>
      <div style={{ display: "flex", alignItems: "center", gap: "14px", padding: "8px 16px" }}>
        <span style={{ ...big, fontSize: "22px", color: COLORS.amber, display: "flex", alignItems: "center", gap: "6px" }}><FizzIcon size={20} /><span ref={cash} data-service-cash>0</span></span>
        <div style={{ flex: 1, height: "8px", borderRadius: "4px", background: COLORS.paperAlt, overflow: "hidden" }}><div ref={time} style={{ height: "100%", width: "100%", background: COLORS.amber, borderRadius: "4px" }} /></div>
        <span style={{ ...small, visibility: "hidden", whiteSpace: "nowrap" }}>Série <b ref={run} style={{ ...big, fontSize: "18px", color: COLORS.ink }} /></span>
        <button type="button" aria-label="Pause" onClick={() => { game.current.lift(); setPaused(true); }} style={{ background: "none", border: "none", padding: "8px", margin: "-4px -8px", cursor: "pointer", display: "flex" }}><NavIcon name="pause" size={20} color={COLORS.amber} /></button>
      </div>
      <svg ref={svg} data-service-scene viewBox="0 0 390 600" preserveAspectRatio="xMidYMax meet" role="img" aria-label="Le comptoir, les clients et les postes" style={{ flex: 1, minHeight: 0, width: "100%", display: "block", touchAction: "none", cursor: "pointer" }}>
        <g ref={back} />
        <g ref={front} />
      </svg>
      <div style={{ position: "absolute", left: 0, right: 0, top: "52px", display: "flex", justifyContent: "center", pointerEvents: "none" }}><span ref={tip} data-service-tip style={{ display: "none", background: COLORS.ink, color: COLORS.paper, fontWeight: 600, fontSize: "15px", borderRadius: "10px", padding: "8px 14px" }} /></div>
      {paused && (
        <div style={{ position: "absolute", inset: 0, background: "rgba(5,12,20,0.75)", display: "flex", alignItems: "center", justifyContent: "center", padding: "20px" }}>
          <div data-service-pause role="dialog" aria-label="Pause" style={{ width: "260px", background: COLORS.surface, borderRadius: "16px", padding: "20px", textAlign: "center" }}>
            <div style={{ ...big, fontSize: "24px", marginBottom: "16px" }}>Pause</div>
            <PrimaryButton onClick={() => setPaused(false)} style={{ width: "100%" }}>Reprendre</PrimaryButton>
            <button type="button" onClick={onQuit} style={quiet}>Quitter sans rien gagner</button>
          </div>
        </div>
      )}
    </div>
  );
}

// Ce que le service a rapporté.
function End({ result, bar, now, onAgain, onClose }) {
  const { g, got, before } = result;
  const { night } = g;
  const mask = goals(night, g).reduce((n, o, i) => n | (o.ok ? 1 << i : 0), 0); // les étoiles de ce service-ci ; celles d'avant restent gagnées (liste des ambiances)
  const opened = NIGHTS.filter((n) => nightOpen(bar.service, n) && !nightOpen(before, n));
  const old = before.best[night.id] || 0;
  const facts = [[g.served, "servis"], [g.lost, g.lost > 1 ? "partis" : "parti"], [`${g.perfect} / ${g.beers}`, "parfaites"], [g.best, "meilleure série"]];
  return (
    <div data-service-end={got} style={{ display: "flex", flexDirection: "column", height: "100%", boxSizing: "border-box", overflowY: "auto", padding: "10px 20px calc(16px + env(safe-area-inset-bottom, 0px))" }}>
      <div style={{ display: "flex", alignItems: "center" }}><h1 style={{ ...big, fontWeight: 800, fontSize: "26px", lineHeight: 1.1, margin: 0, flex: 1 }}>{night.name}</h1><Close onClick={onClose} /></div>
      <div style={{ margin: "auto 0", padding: "18px 0" }}>
        <div style={{ display: "flex", justifyContent: "center", marginBottom: "16px" }}><Stars mask={mask} size={46} /></div>
        <div style={{ ...big, fontSize: "40px", lineHeight: 1, color: COLORS.amber, display: "flex", justifyContent: "center" }}><Fizz n={got} size={34} sign="+" /></div>
        {old > 0 && g.best > old && <div style={{ textAlign: "center", marginTop: "10px", fontWeight: 700, color: GOLD }}>Ta meilleure série ici !</div>}
        <div style={{ display: "flex", justifyContent: "space-between", margin: "24px 0 20px", textAlign: "center" }}>{facts.map(([n, t]) => <div key={t}><div style={{ ...big, fontSize: "20px" }}>{n}</div><div style={small}>{t}</div></div>)}</div>
        <SectionTitle>Ce service</SectionTitle>
        <Goals night={night} mask={mask} />
        {opened.map((n) => <div key={n.id} data-service-opened={n.id} style={{ marginTop: "16px", padding: "11px 14px", borderRadius: "12px", border: `2px solid ${GOLD}`, fontSize: "14.5px" }}>Nouvelle ambiance : <b>{n.name}</b></div>)}
      </div>
      <div style={{ ...small, textAlign: "center", marginBottom: "10px" }}>Prochain service : {shareText(serviceShare(bar, now)).toLowerCase()}</div>
      <PrimaryButton onClick={onAgain} style={{ width: "100%" }}>Encore un service</PrimaryButton>
    </div>
  );
}

// `onFinish(g)` enregistre le service et rend les Fizz gagnés.
export function BarService({ bar, barName, clock, onFinish, onClose }) {
  const [night, setNight] = useState(null);
  const [result, setResult] = useState(null);
  const now = clock();
  const first = useMemo(() => starsOf(bar.service) === 0, [bar.service]);
  return createPortal(
    <div data-service role="dialog" aria-label="Le service" style={{ position: "fixed", inset: 0, zIndex: 55, background: COLORS.paper, color: COLORS.ink, fontFamily: "'Work Sans', sans-serif", display: "flex", justifyContent: "center" }}>
      <div style={{ width: "100%", maxWidth: "480px", boxSizing: "border-box", height: "100%", paddingTop: "env(safe-area-inset-top, 0px)" }}>
        {result ? (
          <End result={result} bar={bar} now={now} onAgain={() => { setResult(null); setNight(null); }} onClose={onClose} />
        ) : night ? (
          <Play bar={bar} barName={barName} night={night} now={now} first={first} onQuit={() => setNight(null)} onDone={(g) => { const before = bar.service; setResult({ g, before, got: onFinish(g) }); }} />
        ) : (
          <Choice bar={bar} now={now} onPlay={setNight} onClose={onClose} />
        )}
      </div>
    </div>,
    document.body
  );
}

// Le bouton sous « Encaisser », à la place de l'ancien coup de feu.
// `children` : les autres jeux du bar, en icônes à côté (Dart Fever, The Pool Game, The Pinball Game) ; `below` : sur leur propre rangée, dessous, quand il y en a trois ou plus.
export function ServiceButton({ bar, onClick, below, children }) {
  return (
    <>
    <div style={{ display: "flex", alignItems: "center", gap: "12px", marginTop: "10px" }}>
      <button type="button" data-service-open onClick={onClick} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", width: "100%", boxSizing: "border-box", padding: "11px 16px", borderRadius: "10px", border: `2px solid ${COLORS.amber}`, background: "transparent", color: COLORS.ink, fontFamily: "'Work Sans', sans-serif", fontWeight: 700, fontSize: "15px", cursor: "pointer" }}>
        Servir les clients
        <span style={{ display: "flex", alignItems: "center", gap: "5px", ...big, fontSize: "16px" }}><Star on />{starsOf(bar.service)}</span>
      </button>
      {!below && children}
      <Help about="Le service" />
    </div>
    {below && <div data-bar-games style={{ display: "flex", justifyContent: "center", gap: "16px", marginTop: "12px" }}>{children}</div>}
    </>
  );
}
